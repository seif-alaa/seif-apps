begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select plan(70);
update plan_settings set free_days = 0; -- demo data gives free days
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('rival@test.dev') as rival \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
select id as caps from categories where slug = 'caps' \gset
select id as cairo from cities where slug = 'cairo' \gset
select pg_temp.act_as(:'rival'); select create_supplier_company('Rival', 'en') as sup2 \gset
reset role;
select pg_temp.act_as(:'owner'); select create_supplier_company('Nile Caps', 'en') as sup \gset
reset role;
insert into supplier_members values (:'sup', :'staff', 'staff');
select id as a from applications where supplier_id = :'sup' \gset
select id as a2 from applications where supplier_id = :'sup2' \gset

-- writing
select pg_temp.act_as(:'owner');
select is((select status from applications), 'draft', 'a new company starts with a draft');
select throws_ok(format('select submit_application(%L)', :'sup'), 'P0001', 'incomplete', 'an empty application cannot be sent');
select lives_ok(format($$select save_application_company(%L, '{"en":"Nile Caps","ar":"كابات النيل"}', 'Nile LLC', 'own_factory', %L, 'Omar', 'o@nile.test', '+20 100 000 0000')$$, :'sup', :'cairo'), 'company section saves');
select throws_ok(format($$select save_application_company(%L, '{"en":" "}', 'Nile LLC', 'own_factory', %L, 'Omar', 'o@nile.test', '+20 100 000 0000')$$, :'sup', :'cairo'), '23514', 'name_required', 'a company keeps a name');
select is((select country_code from suppliers where id = :'sup'), 'EG', 'the country follows the city');
select is(application_missing(:'sup'), array['categories','moq','lead_time','factory_address','machines','capacity','sample_photos','factory_photos','documents'], 'the factory track lists its own missing answers');
select throws_ok(format('select save_application_production(%L, array[%L]::uuid[], 500, 100, ''piece'', 10, 20, ''Road 1'', ''10 machines'', 9000, null, null)', :'sup', :'caps'), '23514', null, 'MOQ range must run upwards');
select lives_ok(format('select save_application_production(%L, array[%L]::uuid[], 100, 500, ''piece'', 10, 20, ''Road 1'', ''10 machines'', 9000, null, null)', :'sup', :'caps'), 'production section saves');
select lives_ok(format('select add_supplier_photo(%L, ''sample'', %L)', :'sup', :'sup' || '/s1.webp'), 'sample photo');
select lives_ok(format('select add_supplier_photo(%L, ''factory'', %L)', :'sup', :'sup' || '/f1.webp'), 'factory photo');
select throws_ok(format('select add_supplier_photo(%L, ''sample'', %L)', :'sup', :'sup2' || '/x.webp'), '23514', null, 'not in another company''s folder');
select is(add_supplier_document(:'sup', 'tax_card', :'sup' || '/d1.pdf'), 'saved', 'document');
select throws_ok('insert into applications (supplier_id) select supplier_id from supplier_members', '42501', null, 'no direct writes to applications');
select throws_ok('update applications set status = ''approved''', '42501', null, 'an owner cannot approve by hand');
reset role;
select pg_temp.act_as(:'staff');
select throws_ok(format('select submit_application(%L)', :'sup'), '42501', null, 'staff cannot send the application');
select is_empty('select 1 from supplier_photos', 'or see its files'); reset role;
select pg_temp.act_as(:'rival');
select throws_ok(format('select submit_application(%L)', :'sup'), '42501', null, 'nor can another supplier');
select is(application_missing(:'sup'), null, 'who learns nothing about it');
select is((select count(*) from applications), 1::bigint, 'and sees only their own'); reset role;

-- the other track asks other questions
select pg_temp.act_as(:'rival');
select save_application_company(:'sup2', '{"en":"Rival"}', 'R', 'without_factory', :'cairo', 'R', 'r@r.test', '+20 100 000 0001');
select ok(application_missing(:'sup2') @> array['sourcing_method','makers'] and not application_missing(:'sup2') && array['machines','factory_photos','factory_address'], 'the track without a factory asks how they source');
reset role;

-- sent: locked
select pg_temp.act_as(:'owner');
select lives_ok(format('select submit_application(%L)', :'sup'), 'a complete application is sent');
select throws_ok(format('select submit_application(%L)', :'sup'), 'P0001', null, 'once');
select throws_ok(format('select add_supplier_photo(%L, ''sample'', %L)', :'sup', :'sup' || '/late.webp'), 'P0001', 'not_editable', 'then it is locked');
select throws_ok(format('select save_supplier_details(%L, ''Other name'')', :'sup'), 'P0001', 'not_editable', 'through every door');
select throws_ok(format('select invite_to_interview(%L)', :'a'), '42501', null, 'a supplier cannot move themselves on');
select throws_ok(format('select pass_check(%L, ''interview'', current_date, ''fine'')', :'a'), '42501', null, 'or pass a check');
select throws_ok(format('select approve_application(%L)', :'a'), '42501', null, 'or approve');
reset role;

-- we need something from you
select pg_temp.act_as(:'boss');
select throws_ok(format('select invite_to_interview(%L)', :'a2'), 'P0001', 'wrong_stage', 'a draft cannot be moved on');
select lives_ok(format('select request_information(%L, ''Clearer tax card, please'')', :'a'), 'an admin asks for something');
select throws_ok(format('select request_information(%L, ''And more'')', :'a'), 'P0001', 'already_asked', 'one question at a time');
reset role;
select pg_temp.act_as(:'owner');
select is((select message from information_requests), 'Clearer tax card, please', 'the owner reads it');
select lives_ok(format('select add_supplier_document(%L, ''tax_card'', %L)', :'sup', :'sup' || '/d2.pdf'), 'and can add files');
select throws_ok(format('select remove_supplier_file(%L, ''document'', %L)', :'sup', (select id from supplier_documents limit 1)), 'P0001', 'not_editable', 'but not remove any');
select lives_ok(format('select answer_information_request(%L, ''Here it is'')', :'sup'), 'and answers');
select throws_ok(format('select add_supplier_document(%L, ''tax_card'', %L)', :'sup', :'sup' || '/d3.pdf'), 'P0001', 'not_editable', 'which locks it again');
reset role;

-- interview
select pg_temp.act_as(:'boss');
select lives_ok(format('select invite_to_interview(%L)', :'a'), 'invited to an interview');
select throws_ok($$select open_interview_slots(current_date - 1, '10:00', 1, 30, 'call', '123', 'Africa/Cairo')$$, 'P0001', 'in_the_past', 'no slots in the past');
select is(open_interview_slots(current_date + 200, '10:00', 3, 30, 'video', 'https://meet.test/secret', 'Africa/Cairo'), 3, 'three slots in a row');
select is(open_interview_slots(current_date + 200, '10:00', 3, 30, 'video', 'https://meet.test/secret', 'Africa/Cairo'), 0, 'opening them again adds none');
reset role;
select is((select to_char(starts_at at time zone 'Africa/Cairo', 'HH24:MI') from interview_slots order by starts_at offset 1 limit 1), '10:30', 'times are local times');
select id as s1 from interview_slots order by starts_at limit 1 \gset
select id as s2 from interview_slots order by starts_at offset 1 limit 1 \gset
select pg_temp.act_as(:'rival');
select is_empty(format('select * from available_interview_slots(%L)', :'sup2'), 'no times before the interview stage'); reset role;
select pg_temp.act_as(:'owner');
select is((select count(*) from available_interview_slots(:'sup')), 3::bigint, 'the invited supplier sees free times');
select is_empty('select place from interview_slots', 'not the link');
select lives_ok(format('select book_interview(%L, %L)', :'sup', :'s1'), 'and books one');
select is((select place from interview_slots), 'https://meet.test/secret', 'then sees its link');
select lives_ok(format('select book_interview(%L, %L)', :'sup', :'s2'), 'and can change it');
select is((select count(*) from interview_bookings where cancelled_at is null), 1::bigint, 'holding one time only');
reset role;
update applications set status = 'interview', submitted_at = now() where id = :'a2';
select pg_temp.act_as(:'rival');
select throws_ok(format('select book_interview(%L, %L)', :'sup2', :'s2'), 'P0001', 'slot_taken', 'a taken time cannot be booked twice');
select throws_ok(format('select book_interview(%L, %L)', :'sup', :'s1'), '42501', null, 'or booked for someone else'); reset role;

-- checks and approval
select pg_temp.act_as(:'boss');
select throws_ok(format('select pass_check(%L, ''quality'', current_date, ''x'')', :'a'), 'P0001', 'wrong_stage', 'checks keep their order');
select throws_ok(format('select pass_check(%L, ''interview'', current_date + 9, ''x'')', :'a'), 'P0001', 'bad_date', 'a check cannot be in the future');
select lives_ok(format('select pass_check(%L, ''interview'', current_date, ''Knows the trade. PRIVATE'')', :'a'), 'interview passed');
select throws_ok(format('select approve_application(%L)', :'a'), 'P0001', 'checks_missing', 'no approval before the quality check');
select lives_ok(format('select pass_check(%L, ''quality'', current_date, ''Good stitching'')', :'a'), 'quality passed');
select lives_ok(format('select approve_application(%L, current_date + 365)', :'a'), 'approved');
reset role;
select is(app.supplier_access(:'sup'), 'expired', 'approved without a plan is still not public');
insert into supplier_subscriptions (supplier_id, status, current_period_end) values (:'sup', 'trial', now() + interval '9 days');
select is(app.supplier_access(:'sup'), 'public', 'with a plan it is');
select pg_temp.act_as(:'owner');
select is_empty('select 1 from application_notes', 'the owner never sees admin notes'); reset role;
select pg_temp.act_as(null);
select throws_ok('select 1 from application_notes', '42501', null, 'nor do visitors');
select throws_ok('select 1 from applications', '42501', null, 'who cannot see applications either'); reset role;

-- suspension
select pg_temp.act_as(:'owner'); select throws_ok(format('select restore_supplier(%L)', :'sup'), '42501', null, 'a supplier cannot restore itself'); reset role;
select pg_temp.act_as(:'boss'); select suspend_supplier(:'sup', 'Complaint'); reset role;
select is(app.supplier_access(:'sup'), 'suspended', 'suspending hides at once');
select pg_temp.act_as(:'boss'); select restore_supplier(:'sup'); reset role;
select is(app.supplier_access(:'sup'), 'public', 'restoring brings it back');

-- not approved, then again
select pg_temp.act_as(:'boss');
select throws_ok(format('select reject_application(%L, '' '', current_date + 30)', :'a2'), 'P0001', 'reason_required', 'a reason is required');
select lives_ok(format('select reject_application(%L, ''No samples'', current_date + 30)', :'a2'), 'not approved');
select throws_ok(format('select approve_application(%L)', :'a2'), 'P0001', 'wrong_stage', 'which cannot be turned into approval'); reset role;
select pg_temp.act_as(:'rival'); select throws_ok(format('select reapply(%L)', :'sup2'), 'P0001', 'too_early', 'reapplying waits for the date'); reset role;
update applications set reapply_on = current_date where id = :'a2';
update supplier_verifications set interview_passed_on = current_date where supplier_id = :'sup2';
select pg_temp.act_as(:'rival'); select lives_ok(format('select reapply(%L)', :'sup2'), 'then works');
select is((select interview_passed_on from supplier_verifications where supplier_id = :'sup2'), null, 'and old checks do not count'); reset role;
select ok((select count(*) from admin_log where admin_id = :'boss') >= 9, 'every admin decision is logged');
select * from finish();
rollback;
