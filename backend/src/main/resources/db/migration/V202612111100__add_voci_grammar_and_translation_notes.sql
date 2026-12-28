-- How a word is pronounced and inflected, as the dictionary shows it. All optional: words added by hand and older
-- words have none until they are filled from the dictionary.
alter table voci
   add column ipa              varchar(100),
   add column kotus_type       smallint check (kotus_type between 1 and 99),
   add column verb_group       smallint check (verb_group between 1 and 6),
   add column stem             varchar(100),
   add column past_participle  varchar(100),
   add column genitive         varchar(100),
   add column partitive        varchar(100),
   add column plural_partitive varchar(100);

-- The qualifier of a translation, e.g. "building" for "house (building)", and its usage labels, e.g.
-- "colloquial, informal", as one display string.
alter table voci_translation
   add column note   varchar(255),
   add column labels varchar(255);
