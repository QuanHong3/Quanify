-- How each theme's planet sits and looks on the map.
-- pos_x / pos_y: where the owner dragged it, as an offset from the centre planet (null until moved).
-- surface: a chosen pattern (null lets the theme id pick one).
-- image: an uploaded picture as a small data URL; image_stamp changes with every upload.
alter table themes
  add column pos_x real,
  add column pos_y real,
  add column surface text check (surface in ('bands', 'rock', 'storm', 'ice')),
  add column image text check (image is null or char_length(image) < 600000),
  add column image_stamp timestamptz;

-- The self theme behind the centre planet (QUAN). At most one.
alter table themes add column is_self boolean not null default false;
create unique index themes_one_self on themes (is_self) where is_self;
