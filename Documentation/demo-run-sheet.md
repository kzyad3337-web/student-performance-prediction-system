# Live Demo Run Sheet

This script is for a real recording after the local web app is reachable in the recording browser. The recording itself is not included yet because the current browser cannot access the isolated local dev server.

1. Show the Dashboard and point out the actual roster count, saved prediction count and last measured model accuracy.
2. Open Students and search for `UCI-MAT-0001`.
3. Open Prediction History to show the saved database result for that source record.
4. Open Analytics and explain that chart totals come from MongoDB aggregation queries over observed final grades.
5. Open Model Performance and explain the 835/209 stratified split, the 10/20 threshold, and both classifier results.
6. If there is time, demonstrate the create/edit/delete flow using a clearly labeled temporary student record and then remove it.
7. Finish by showing the architecture diagram and the prediction-history record in the API docs.

Avoid showing the MongoDB URI, local credentials, student details beyond public UCI sample identifiers, or unsupported claims about the model.
