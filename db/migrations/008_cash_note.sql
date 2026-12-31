-- "Other" says nothing by itself, so a cash movement can have a few words with it.
alter table cash_movements add column note text;
