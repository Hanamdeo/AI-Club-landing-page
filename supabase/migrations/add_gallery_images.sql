-- Add bulk images array to gallery_items while keeping image_url/image_path as the feature image
alter table public.gallery_items
  add column if not exists images jsonb not null default '[]'::jsonb;

-- Backfill existing single-image rows into the images array if images is empty
update public.gallery_items
set images = jsonb_build_array(
  jsonb_build_object(
    'url', image_url,
    'path', image_path
  )
)
where jsonb_array_length(images) = 0
  and image_url <> '';

-- Refresh PostgREST schema cache so the API immediately recognizes the new column
notify pgrst, 'reload schema';
