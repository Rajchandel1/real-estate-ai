-- Additive and backwards compatible: existing cover images remain untouched.
alter table public.properties add column if not exists images text[] not null default '{}';
alter table public.properties drop constraint if exists properties_images_limit;
alter table public.properties add constraint properties_images_limit check (
 cardinality(images)<=5 and array_position(images,null) is null
);
