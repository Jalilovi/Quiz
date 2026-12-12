begin;

-- Keep source IDs stable. Open and completed live rooms retain their existing snapshots.
update quiz_private.bank
set question = $q$
{"text":"$4x-7=29$ olarsa, $x$ neçədir?","options":["7","9","11","12"],"correct":1,"explanation":"$4x=29+7=36$, deməli $x=9$.","seconds":20}
$q$::jsonb,
    translations = $q$
{"tr":{"text":"$4x-7=29$ ise $x$ kaçtır?","options":["7","9","11","12"],"correct":1,"explanation":"$4x=29+7=36$, dolayısıyla $x=9$.","seconds":20},"ka":{"text":"თუ $4x-7=29$, რამდენია $x$?","options":["7","9","11","12"],"correct":1,"explanation":"$4x=29+7=36$, ამიტომ $x=9$.","seconds":20}}
$q$::jsonb
where id = 'v2-m8-normal-1';

update quiz_private.bank
set question = $q$
{"text":"რომელი სიტყვაა მრავლობით რიცხვში წინადადებაში „ეზოში ბავშვები თამაშობენ“?","options":["თამაშობენ","ეზოში","ბავშვი","ბავშვები"],"correct":3,"explanation":"„ბავშვები“ არსებითი სახელის „ბავშვი“ მრავლობითი ფორმაა.","seconds":20}
$q$::jsonb
where id = 'v2-ka5-02';

update quiz_private.bank
set question = jsonb_set(question,'{text}',to_jsonb(
  'Choose the conjunction that shows contrast: Sam did not bring a coat ___ it was cold.'::text))
where id = 'v2-en6-12';

commit;
