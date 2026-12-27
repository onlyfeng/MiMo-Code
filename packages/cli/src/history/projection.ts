import { sql } from "drizzle-orm"
import { PartTable } from "../session/session.sql"
import { attachmentListOmitted } from "./media"

// Project in SQLite so unused media and metadata never cross the driver boundary.
export function projection(preview = false) {
  const field = (path: string) => {
    // Keep JSON escapes until the final JSON.parse: older SQLite versions
    // truncate strings at NUL when json_extract converts them to SQL text.
    const value = sql`${PartTable.data} -> ${path}`
    if (!preview) return sql`json(${value})`
    // Count decoded bytes on a disposable copy, replacing NUL with an equally
    // sized control character. The original value, including literal escape
    // sequences, is preserved in the output below.
    const size = sql`length(CAST(json_extract(replace(${value}, ${"\\u0000"}, ${"\\u0001"}), '$') AS BLOB))`
    return sql`json(CASE WHEN ${size} > 4000 THEN '"[large field omitted; use history get part_id]"' ELSE ${value} END)`
  }
  // Imports and index repair classify text with the same flags as the live
  // writer. Keep the rest of the metadata and all preview rows unchanged.
  const classification = preview
    ? sql``
    : sql`
      'synthetic', ${field("$.synthetic")},
      'metadata', json_object('mimo', json_object('kind', ${field("$.metadata.mimo.kind")})),`
  const attachments = sql`(SELECT json_group_array(json_object(
    'filename', json(value -> '$.filename'),
    'mime', json(value -> '$.mime'),
    'source', json(value -> '$.source'),
    'url', CASE WHEN lower(substr(json_extract(value, '$.url'), 1, 5)) != 'data:'
      AND lower(substr(json_extract(value, '$.url'), 1, 10)) != 'mimo-blob:' THEN json(value -> '$.url') END
  )) FROM json_each(${PartTable.data}, '$.state.attachments'))`
  // Preview bounds the entire serialized metadata list below: even tiny
  // attachments form an unbounded driver payload when the list is long. Keep
  // an array-shaped notice for preview consumers; get reads original parts.
  const toolOutput = () => {
    if (!preview) return field("$.state.output")
    const value = sql`json_extract(${PartTable.data}, '$.state.output')`
    return sql`CASE
      WHEN lower(substr(${value}, 1, 10)) = 'mimo-blob:' THEN
        COALESCE(${field("$.state.metadata.outputPreview")}, '[large field omitted; use history get part_id]')
      ELSE ${field("$.state.output")}
    END`
  }
  // Under preview mode, outputPreview is already projected into state.output for externalized blobs;
  // omit it from metadata to avoid duplicating up to 4000 chars or bypassing the 4000-byte preview cap.
  const toolMetadata = preview
    ? sql`NULL`
    : sql`CASE WHEN json_extract(${PartTable.data}, '$.state.metadata.outputPreview') IS NOT NULL THEN json_object('outputPreview', json_extract(${PartTable.data}, '$.state.metadata.outputPreview')) END`
  return {
    id: PartTable.id,
    message_id: PartTable.message_id,
    session_id: PartTable.session_id,
    time_created: PartTable.time_created,
    data: sql<string>`json_object(
      'type', json_extract(${PartTable.data}, '$.type'),
      ${classification}
      'text', ${field("$.text")},
      'filename', ${field("$.filename")},
      'mime', ${field("$.mime")},
      'url', CASE WHEN lower(substr(json_extract(${PartTable.data}, '$.url'), 1, 5)) != 'data:'
        AND lower(substr(json_extract(${PartTable.data}, '$.url'), 1, 10)) != 'mimo-blob:' THEN ${field("$.url")} END,
      'source', ${field("$.source")},
      'prompt', ${field("$.prompt")},
      'description', ${field("$.description")},
      'agent', ${field("$.agent")},
      'command', ${field("$.command")},
      'name', ${field("$.name")},
      'files', ${field("$.files")},
      'projection', json_object('summary', ${field("$.projection.summary")}, 'manifest', ${field("$.projection.manifest")}),
      'message', ${field("$.message")},
      'error', json_object('data', json_object(
        'message', ${field("$.error.data.message")},
        'responseBody', ${field("$.error.data.responseBody")}
      )),
      'snapshot', ${field("$.snapshot")},
      'checkpointDir', ${field("$.checkpointDir")},
      'checkpointNumber', ${field("$.checkpointNumber")},
      'coveredUpTo', ${field("$.coveredUpTo")},
      'reason', ${field("$.reason")},
      'cost', ${field("$.cost")},
      'tokens', ${field("$.tokens")},
      'tool', ${field("$.tool")},
      'state', json_object(
        'status', json_extract(${PartTable.data}, '$.state.status'),
        'input', ${field("$.state.input")},
        'output', ${toolOutput()},
        'metadata', ${toolMetadata},
        'error', ${field("$.state.error")},
        'attachments', json(${preview
          ? sql`CASE WHEN length(CAST(${attachments} AS BLOB)) > 4000
              THEN json_array(json_object('mime', ${attachmentListOmitted}))
              ELSE ${attachments} END`
          : attachments})
      ))`.mapWith((value: string) => JSON.parse(value) as typeof PartTable.$inferSelect.data),
  }
}
