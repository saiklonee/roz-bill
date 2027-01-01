-- The owner's own word for a group of items, such as "Snacks". Nothing means no category.
alter table items add category text check (length(trim(category)) between 1 and 30);
