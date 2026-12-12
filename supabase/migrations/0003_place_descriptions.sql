-- A short description the owner writes about a theme or a folder.
-- Visitors can read it, like the names.
alter table themes
  add column description text check (description is null or char_length(description) <= 280);

alter table folders
  add column description text check (description is null or char_length(description) <= 280);
