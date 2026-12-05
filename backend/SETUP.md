# Apps Script backend setup

1. Create/open the Google Sheet that should store wedding data.
2. Open **Extensions → Apps Script**.
3. Replace the starter editor content with `Code.gs` from this folder and save.
4. In **Project Settings → Script Properties**, optionally add:
   - `PHOTO_FOLDER_NAME` = `Manthan & Isha Wedding Photos`
5. Run `setup_` once from the editor and authorize access to Sheets and Drive. It creates only missing tabs and adds default event rows only when the EVENTS tab has no data rows.
6. Deploy → New deployment → Web app:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Copy the `/exec` URL. Add it as `apiUrl` in `assets/config.js`.
8. Test public data, a test guest RSVP, and a small photo upload before inviting guests.

## Important limitations / safety
- Public QR uploads are PIN-free as requested. Anyone with a function QR can submit images; server-side checks restrict MIME types and file size, but public uploads can still be abused. Monitor the Drive folder and remove unwanted files.
- The starter upload flow is limited to 12 MB per image due Apps Script request/runtime limits. It preserves bytes and does not compress images, but is not an unlimited large-file uploader.
- Drive files inherit the owner's Drive permissions. Do not make the entire Drive folder public. A later gallery access layer should create controlled thumbnails/preview links and require host approval before public display.
- This starter API does not yet implement the full admin dashboard, guest creation, QR generator, announcement management, or bulk ZIP export. Those are the next migration phase; keep the old Apps Script deployment active until they are ported and tested.
- Keep the spreadsheet private. Do not put spreadsheet IDs, admin passwords, tokens or guest phone numbers in the public GitHub repository.
