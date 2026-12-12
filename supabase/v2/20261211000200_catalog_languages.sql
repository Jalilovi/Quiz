begin;

-- Expose language availability without exposing question text, keys or answers.
create or replace function public.quiz_catalog() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(
    (to_jsonb(b) - array['question','translations','answer_key_url','reuse_note','verified']) ||
    jsonb_build_object('languages',array[b.language] || array(
      select lang from jsonb_each(b.translations) as tr(lang,question)
      where lang in ('az','tr','ka','en') and lang <> b.language
        and quiz_private.valid_question(question)
      order by lang
    )) order by b.subject,b.year,b.variant,b.number,b.id
  ),'[]')
  from quiz_private.bank b where verified
$$;

commit;
