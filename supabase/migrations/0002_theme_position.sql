-- Where the owner dragged each theme's planet on the map. Null until moved.
alter table themes add column pos_x real, add column pos_y real;
