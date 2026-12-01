"""Read the public title metadata from Wix as native-shaped items for the catalog exporter."""
import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


COLLECTION = "LaffertyMotifTitles"
QUERY_URL = "https://www.wixapis.com/wix-data/v2/items/query"
SITE_ID = "d85aedc1-a24f-4e02-93a3-74601030f211"
FIELDS = (
    "title", "titleParts", "workType", "publicationYear", "firstPublication", "edition", "publicationVariants",
    "sourceUrl", "commentaryUrl", "aliases", "readingStatus", "scopeNote",
)


def read_titles(query_page):
    """Return each ID once, failing if paging changes underneath the export."""
    items = {}
    total = None
    while total is None or len(items) < total:
        body = {
            "dataCollectionId": COLLECTION,
            "query": {
                "fields": list(FIELDS),
                "paging": {"limit": 100, "offset": len(items)},
                "sort": [{"fieldName": "_id", "order": "ASC"}],
            },
            "returnTotalCount": True,
        }
        page = query_page(body)
        current_total = page["pagingMetadata"]["total"]
        if total is not None and current_total != total:
            raise ValueError("The collection changed during export. Run it again.")
        total = current_total
        rows = page["dataItems"]
        if not rows and len(items) < total:
            raise ValueError("Wix returned an incomplete page of title records.")
        for row in rows:
            item_id = row["id"]
            if item_id in items:
                raise ValueError("Repeated Wix title ID: " + item_id)
            data = row["data"]
            items[item_id] = {
                "id": item_id,
                "data": {k: data[k] for k in FIELDS if k in data},
            }
    if not items or len(items) != total:
        raise ValueError("Wix returned an empty or inconsistent title snapshot.")
    return [items[k] for k in sorted(items)]


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    key = os.environ.get("WIX_API_KEY")
    if not key:
        sys.exit("Set WIX_API_KEY to a Wix API key with Read Data Items permission.")

    def query_page(body):
        request = Request(
            QUERY_URL,
            data=json.dumps(body).encode("utf-8"),
            headers={
                "Authorization": key,
                "wix-site-id": SITE_ID,
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urlopen(request, timeout=30) as response:
            return json.load(response)

    try:
        titles = read_titles(query_page)
    except (HTTPError, URLError, TimeoutError, ValueError, KeyError) as error:
        sys.exit(f"Could not export Wix titles: {error}")
    json.dump(titles, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
