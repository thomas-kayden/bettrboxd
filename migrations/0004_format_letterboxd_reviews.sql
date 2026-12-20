UPDATE reviews
SET text = replace(replace(replace(text, ' - ', char(10) || '- '), ' – ', char(10) || '- '), ' — ', char(10) || '- '),
    updated_at = CURRENT_TIMESTAMP
WHERE source = 'letterboxd';
