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
  AND substr(json_extract(`data`, '$.part.text'), -length('## My request:')) = '## My request:';
