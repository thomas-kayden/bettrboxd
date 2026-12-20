UPDATE reviews
SET text = replace(replace(replace(text, '&#039;', ''''), '&apos;', ''''), '&amp;', '&'),
    updated_at = CURRENT_TIMESTAMP
WHERE source = 'letterboxd';
