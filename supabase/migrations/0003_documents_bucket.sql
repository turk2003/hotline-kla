-- Private bucket for generated monthly document sets. No storage policies: only the service role touches it.
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
on conflict (id) do nothing;
