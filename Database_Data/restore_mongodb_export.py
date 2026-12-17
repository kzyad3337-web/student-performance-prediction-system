import argparse
from pathlib import Path
from bson import json_util
from pymongo import MongoClient, ReplaceOne

parser=argparse.ArgumentParser(description='Merge an Extended JSON MongoDB export into a database using upserts.')
parser.add_argument('--uri',default='mongodb://localhost:27017')
parser.add_argument('--database',default='student_performance')
args=parser.parse_args()
source=Path(__file__).with_name('mongodb_export.json')
payload=json_util.loads(source.read_text(encoding='utf-8'))
client=MongoClient(args.uri)
db=client[args.database]
for name,documents in payload['collections'].items():
    if documents:
        result=db[name].bulk_write([ReplaceOne({'_id':doc['_id']},doc,upsert=True) for doc in documents],ordered=False)
        print(f'{name}: {len(documents)} documents; inserted={result.upserted_count}, matched={result.matched_count}')
client.close()
