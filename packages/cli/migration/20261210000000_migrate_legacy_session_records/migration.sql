-- One-time rewrite of records older engines persisted, so readers no longer normalize them.
-- Error-based retry parts (before 2026-10-22) take the strict message form: the error message and
-- response body joined by a space, attempt 0 when absent, and next/updated at the created time.
-- The message is joined as JSON text (`->`): json_extract would cut a string at an embedded NUL.
UPDATE `part` SET `data` = json_set(json_remove(`data`, '$.error'),
  '$.attempt', coalesce(json_extract(`data`, '$.attempt'), 0),
  '$.phase', 'stream',
  '$.scope', 'live-step',
  '$.kind', 'unknown',
  '$.message', json(CASE
    WHEN `data` -> '$.error.data.message' = '""' THEN coalesce(CASE WHEN json_type(`data`, '$.error.data.responseBody') = 'text' THEN `data` -> '$.error.data.responseBody' END, '""')
    WHEN coalesce(CASE WHEN json_type(`data`, '$.error.data.responseBody') = 'text' THEN `data` -> '$.error.data.responseBody' END, '""') = '""' THEN `data` -> '$.error.data.message'
    ELSE substr(`data` -> '$.error.data.message', 1, length(`data` -> '$.error.data.message') - 1) || ' ' || substr(CASE WHEN json_type(`data`, '$.error.data.responseBody') = 'text' THEN `data` -> '$.error.data.responseBody' END, 2)
  END),
  '$.next', coalesce(json_extract(`data`, '$.time.created'), 0),
  '$.time', json_object('created', coalesce(json_extract(`data`, '$.time.created'), 0), 'updated', coalesce(json_extract(`data`, '$.time.created'), 0)))
WHERE json_extract(`data`, '$.type') = 'retry'
  AND coalesce(json_type(`data`, '$.message'), 'null') = 'null'
  AND coalesce(json_type(`data`, '$.attempt'), 'integer') IN ('integer', 'real')
  AND json_type(`data`, '$.error.data.message') = 'text'
  AND coalesce(json_type(`data`, '$.error.data.responseBody'), 'null') IN ('null', 'text')
  AND (json_type(`data`, '$.time') IS NULL OR json_type(`data`, '$.time.created') IN ('integer', 'real'));--> statement-breakpoint
-- The same rewrite for retry parts inside stored sync events, which replay into other databases.
UPDATE `event` SET `data` = json_set(json_remove(`data`, '$.part.error'),
  '$.part.attempt', coalesce(json_extract(`data`, '$.part.attempt'), 0),
  '$.part.phase', 'stream',
  '$.part.scope', 'live-step',
  '$.part.kind', 'unknown',
  '$.part.message', json(CASE
    WHEN `data` -> '$.part.error.data.message' = '""' THEN coalesce(CASE WHEN json_type(`data`, '$.part.error.data.responseBody') = 'text' THEN `data` -> '$.part.error.data.responseBody' END, '""')
    WHEN coalesce(CASE WHEN json_type(`data`, '$.part.error.data.responseBody') = 'text' THEN `data` -> '$.part.error.data.responseBody' END, '""') = '""' THEN `data` -> '$.part.error.data.message'
    ELSE substr(`data` -> '$.part.error.data.message', 1, length(`data` -> '$.part.error.data.message') - 1) || ' ' || substr(CASE WHEN json_type(`data`, '$.part.error.data.responseBody') = 'text' THEN `data` -> '$.part.error.data.responseBody' END, 2)
  END),
  '$.part.next', coalesce(json_extract(`data`, '$.part.time.created'), 0),
  '$.part.time', json_object('created', coalesce(json_extract(`data`, '$.part.time.created'), 0), 'updated', coalesce(json_extract(`data`, '$.part.time.created'), 0)))
WHERE `type` = 'message.part.updated.1'
  AND json_extract(`data`, '$.part.type') = 'retry'
  AND coalesce(json_type(`data`, '$.part.message'), 'null') = 'null'
  AND coalesce(json_type(`data`, '$.part.attempt'), 'integer') IN ('integer', 'real')
  AND json_type(`data`, '$.part.error.data.message') = 'text'
  AND coalesce(json_type(`data`, '$.part.error.data.responseBody'), 'null') IN ('null', 'text')
  AND (json_type(`data`, '$.part.time') IS NULL OR json_type(`data`, '$.part.time.created') IN ('integer', 'real'));--> statement-breakpoint
-- Image attachment envelopes persisted 2026-09-17 to 2026-11-26 end with a "## My request:" divider
-- but are stored after the user body. Close them as the current position-independent reminder.
UPDATE `part` SET `data` = json_set(`data`, '$.text',
  '<system-reminder>' || char(10)
    || rtrim(substr(json_extract(`data`, '$.text'), 1, length(json_extract(`data`, '$.text')) - length('## My request:')), char(10))
    || char(10) || '</system-reminder>')
WHERE json_extract(`data`, '$.type') = 'text'
  AND json_extract(`data`, '$.synthetic') = 1
  AND json_extract(`data`, '$.metadata.userImageAttachment') = 1
  AND substr(json_extract(`data`, '$.text'), -length('## My request:')) = '## My request:';--> statement-breakpoint
-- Frozen prefixes from older engines are dropped and re-pinned fresh on the next turn (one cache
-- miss): a stored system-tail catalog record or block, a structured-output instruction that its own
-- tools no longer back, the retired {current_session_id} memory placeholder, or an environment
-- status section over the 10,000-character cap.
DELETE FROM `session_prefix_snapshot`
WHERE `skill_catalog` IS NOT NULL
  OR instr(`system`, 'Skills available in this session:') > 0
  OR instr(`system`, '{current_session_id}') > 0
  OR (instr(`system`, 'IMPORTANT: The user has requested structured output.') > 0
    AND NOT EXISTS (SELECT 1 FROM json_each(coalesce(`tools`, '[]')) WHERE json_extract(value, '$.name') = 'StructuredOutput'))
  OR EXISTS (
    SELECT 1 FROM (
      SELECT value AS part, instr(value, char(10) || 'Status:' || char(10)) AS start
      FROM json_each(`system`)
      WHERE instr(value, 'gitStatus:') > 0
    )
    WHERE start > 0 AND CASE
      WHEN instr(substr(part, start), char(10) || char(10) || 'Recent commits:') > 0
        THEN instr(substr(part, start), char(10) || char(10) || 'Recent commits:') - 10
      ELSE length(part) - start - 8
    END > 10000
  );
