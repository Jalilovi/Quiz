begin;
insert into quiz_private.bank (id,subject,grade,topic,difficulty,kind,verified,language,question,translations)
select id,subject,grade,topic,difficulty,'demo',true,lang,
  jsonb_build_object('text',prompt,'options',to_jsonb(options),'correct',answer,'explanation',explanation,'seconds',20),
  translations
from (values
('demo-m1','math',6,'numbers','easy','az','7 × 8 neçə edir?',array['48','54','56','64'],2,'7 × 8 = 56.',
 '{"tr":{"text":"7 × 8 kaç eder?","options":["48","54","56","64"],"correct":2,"explanation":"7 × 8 = 56.","seconds":20},"ka":{"text":"რამდენია 7 × 8?","options":["48","54","56","64"],"correct":2,"explanation":"7 × 8 = 56.","seconds":20}}'::jsonb),
('demo-m2','math',6,'numbers','normal','az','84-ün dörddə biri neçədir?',array['18','20','24','21'],3,'84 ÷ 4 = 21.',
 '{"tr":{"text":"84’ün dörtte biri kaçtır?","options":["18","20","24","21"],"correct":3,"explanation":"84 ÷ 4 = 21.","seconds":20},"ka":{"text":"რამდენია 84-ის მეოთხედი?","options":["18","20","24","21"],"correct":3,"explanation":"84 ÷ 4 = 21.","seconds":20}}'),
('demo-m3','math',7,'geometry','easy','az','Tərəfləri 5 sm və 8 sm olan düzbucaqlının perimetri neçə santimetrdir?',array['13','26','40','80'],1,'2 × (5 + 8) = 26 sm.',
 '{"tr":{"text":"Kenarları 5 cm ve 8 cm olan dikdörtgenin çevresi kaç santimetredir?","options":["13","26","40","80"],"correct":1,"explanation":"2 × (5 + 8) = 26 cm.","seconds":20},"ka":{"text":"რამდენი სანტიმეტრია მართკუთხედის პერიმეტრი, თუ მისი გვერდებია 5 სმ და 8 სმ?","options":["13","26","40","80"],"correct":1,"explanation":"2 × (5 + 8) = 26 სმ.","seconds":20}}'),
('demo-m4','math',8,'algebra','normal','az','$3x + 7 = 22$ olarsa, $x$ neçədir?',array['5','7','9','15'],0,'$3x = 15$, deməli $x = 5$.',
 '{"tr":{"text":"$3x + 7 = 22$ ise $x$ kaçtır?","options":["5","7","9","15"],"correct":0,"explanation":"$3x = 15$, dolayısıyla $x = 5$.","seconds":20},"ka":{"text":"თუ $3x + 7 = 22$, რამდენია $x$?","options":["5","7","9","15"],"correct":0,"explanation":"$3x = 15$, ამიტომ $x = 5$.","seconds":20}}'),
('demo-m5','math',9,'algebra','hard','az','$2(x - 3) = 5x + 9$ tənliyinin həlli hansıdır?',array['−1','1','5','−5'],3,'$2x - 6 = 5x + 9$ və $-3x = 15$, buna görə $x = -5$.',
 '{"tr":{"text":"$2(x - 3) = 5x + 9$ denkleminin çözümü hangisidir?","options":["−1","1","5","−5"],"correct":3,"explanation":"$2x - 6 = 5x + 9$ ve $-3x = 15$, dolayısıyla $x = -5$.","seconds":20},"ka":{"text":"რა არის $2(x - 3) = 5x + 9$ განტოლების ამონახსნი?","options":["−1","1","5","−5"],"correct":3,"explanation":"$2x - 6 = 5x + 9$ და $-3x = 15$, ამიტომ $x = -5$.","seconds":20}}'),
('demo-g1','georgian',5,'vocabulary','easy','ka','რომელია სიტყვა „დიდის“ საპირისპირო მნიშვნელობის სიტყვა?',array['მაღალი','პატარა','გრძელი','ფართო'],1,'„პატარა“ და „დიდი“ საპირისპირო მნიშვნელობის სიტყვებია.','{}'),
('demo-g2','georgian',5,'grammar','normal','ka','რომელი სიტყვაა მრავლობით რიცხვში?',array['სახლი','ხე','წიგნები','წყალი'],2,'„წიგნები“ არის სიტყვა „წიგნის“ მრავლობითი ფორმა.','{}'),
('demo-g3','georgian',6,'grammar','normal','ka','რომელია ზმნა წინადადებაში „ნინო წიგნს კითხულობს“?',array['ნინო','წიგნს','ნინო წიგნს','კითხულობს'],3,'„კითხულობს“ მოქმედებას გამოხატავს.','{}'),
('demo-e1','english',5,'vocabulary','easy','en','Which word means the opposite of “cold”?',array['wet','hot','long','dark'],1,'“Hot” is the opposite of “cold”.','{}'),
('demo-e2','english',6,'grammar','normal','en','Choose the correct sentence.',array['She go to school every day.','She going to school every day.','She goes to school every day.','She gone to school every day.'],2,'Use “goes” with “she” in the present simple.','{}'),
('demo-e3','english',7,'grammar','normal','en','Yesterday, we ___ a film after dinner.',array['watch','watches','watching','watched'],3,'“Yesterday” calls for the past simple in this sentence.','{}'),
('demo-e4','english',8,'grammar','hard','en','If it rains tomorrow, we ___ indoors.',array['will stay','stayed','would have stayed','are stayed'],0,'Use the present simple in the if-clause and “will” in the result clause.','{}')
) as demo(id,subject,grade,topic,difficulty,lang,prompt,options,answer,explanation,translations);
commit;
