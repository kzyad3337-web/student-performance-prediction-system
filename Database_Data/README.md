# MongoDB data snapshot

`mongodb_export.json` is an actual export from the local `student_performance` MongoDB database. It contains the 1,044 imported UCI course records and the model metric and prediction records that were present at export time. The export uses MongoDB Extended JSON so BSON dates and ObjectIds can be preserved.

To restore/merge the snapshot into a local MongoDB database, first install the project's backend requirements from `Project_Files/backend`, then run:

```powershell
py -3.12 Database_Data/restore_mongodb_export.py --uri mongodb://localhost:27017 --database student_performance
```

Restore uses upserts by `_id` and does not drop existing collections. The database is still started separately: use Docker Desktop with the supplied Compose stack, or install MongoDB Community Server and run its service locally.
