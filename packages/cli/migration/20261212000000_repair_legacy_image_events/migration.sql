-- The 20261210 migration closed image reminders in part rows only. Repair any
-- old rows replayed since then and the stored events used by future restores.
UPDATE `part` SET `data` = json_set(`data`, '$.text',
  '<system-reminder>' || char(10)
    || rtrim(substr(json_extract(`data`, '$.text'), 1, length(json_extract(`data`, '$.text')) - length('## My request:')), char(10))
    || char(10) || '</system-reminder>')
WHERE json_extract(`data`, '$.type') = 'text'
  AND json_type(`data`, '$.synthetic') = 'true'
  AND json_type(`data`, '$.metadata.userImageAttachment') = 'true'
  AND substr(json_extract(`data`, '$.text'), -length('## My request:')) = '## My request:';--> statement-breakpoint
UPDATE `event` SET `data` = json_set(`data`, '$.part.text',
  '<system-reminder>' || char(10)
    || rtrim(substr(json_extract(`data`, '$.part.text'), 1, length(json_extract(`data`, '$.part.text')) - length('## My request:')), char(10))
    || char(10) || '</system-reminder>')
WHERE `type` = 'message.part.updated.1'
  AND json_extract(`data`, '$.part.type') = 'text'
  AND json_type(`data`, '$.part.synthetic') = 'true'
  AND json_type(`data`, '$.part.metadata.userImageAttachment') = 'true'
  AND substr(json_extract(`data`, '$.part.text'), -length('## My request:')) = '## My request:';--> statement-breakpoint
-- Both image migrations bypass the history writer. Reuse v8's resumable
-- projection, preview and tokenizer for the range with stale dividers.
-- A clean cursor counts FTS rows, a repair cursor counts parts.
WITH stale AS (
  SELECT min(p.rowid) AS first_id, max(p.rowid) AS last_id
  FROM history_fts AS h JOIN part AS p ON p.id = h.part_id
  WHERE substr(h.body, -length('## My request:')) = '## My request:'
    AND json_extract(p.data, '$.type') = 'text'
    AND json_type(p.data, '$.synthetic') = 'true'
    AND json_type(p.data, '$.metadata.userImageAttachment') = 'true'
    AND substr(json_extract(p.data, '$.text'), -length('</system-reminder>')) = '</system-reminder>'
)
UPDATE history_index_migration SET
  phase = CASE WHEN phase = 'clean' THEN 'clean' ELSE 'repair' END,
  cursor = CASE phase
    WHEN 'clean' THEN cursor
    WHEN 'repair' THEN min(cursor, first_id - 1)
    ELSE first_id - 1 END,
  part_end = CASE WHEN phase IN ('clean', 'repair') THEN max(part_end, last_id) ELSE last_id END
FROM stale
WHERE version = 8 AND first_id IS NOT NULL
  AND (phase IN ('done', 'finalize') OR part_end < last_id OR (phase = 'repair' AND cursor >= first_id));
