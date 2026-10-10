-- Carried from Task 5 review: a code_hash must identify at most one active link code, so
-- link_code_match can never resolve one code to two students.
create unique index student_link_codes_active_hash_uniq
  on public.student_link_codes (code_hash) where revoked_at is null;
