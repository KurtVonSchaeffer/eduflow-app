# CRM API

Lets your CRM see EduFlow's schools, suspend one and restore it. It changes the same setting as **Suspend this school**
on the super-admin's school page: from the chosen day the school's people can still sign in, read and export, but
nearly everything else is view-only. No data is removed.

The CRM only ever sees a school's id, name, short name and status, never its learners, parents or staff.

## Key

Set `CRM_API_KEY` in Vercel to 64 random characters (`openssl rand -hex 32`), redeploy, and give the CRM the same key.
Send it with every request, from the CRM's server and never from a web page:

```
Authorization: Bearer <key>
```

The API is off while the key is empty or shorter than 32 characters. To replace the key, change it in both places and
redeploy. Anyone with the key can suspend any school, so treat it like a password.

## List the schools

`GET /api/crm/schools`

```json
{
  "schools": [
    { "id": "6f9619ff-8b86-4d01-b42d-00cf4fc964ff", "name": "Example School", "slug": "example", "status": "scheduled", "readOnlyFrom": "2027-02-01" }
  ]
}
```

| `status` | Meaning |
|---|---|
| `active` | Everything works. `readOnlyFrom` is `null` |
| `scheduled` | Everything still works, and staff see from which day it becomes view-only |
| `suspended` | View-only since `readOnlyFrom` |

Save the `id` with the customer in the CRM. Names can change.

## Suspend or restore a school

`PATCH /api/crm/schools/<id>`

- Suspend: `{ "readOnlyFrom": "2027-02-01" }`. Today or a later date, in South African time. Two weeks ahead gives the school a warning.
- Restore, or call off a planned suspension: `{ "readOnlyFrom": null }`

It answers with the school as in the list. If an answer never arrives, send the same request again; once the date has
passed it is refused, so check the list first. The super-admin's page and the CRM change the same date, so the last
change counts. Each change is in the audit log (`school.read_only_from_changed`), without a person when it came from the CRM.

## Errors

Errors look like `{ "error": "No such school." }`.

| Code | Meaning |
|---|---|
| 400 | The body or date is wrong. Nothing changed |
| 401 | The key is missing or wrong, or the API is off |
| 404 | There is no school with that id |
| 500 | EduFlow couldn't use its database. Try again later |

## Try it

```bash
curl -H "Authorization: Bearer $CRM_API_KEY" https://<your-domain>/api/crm/schools
```
