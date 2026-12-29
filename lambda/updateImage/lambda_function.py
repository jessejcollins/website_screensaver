import json
from pathlib import Path

import boto3
import urllib3

BING_URI_BASE = "https://www.bing.com"
BING_HP_IMAGE_ARCHIVE = "/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=en-US"

DEST_BUCKET = "website-screensaver"
DEST_KEY = "img/image.jpg"

# let browsers cache the image for 1 day; js/script.js changes the URL to get a new one
CACHE_CONTROL = "max-age=86400"

# seconds, applied separately to connecting and to reading
HTTP_TIMEOUT = 10


def fetch(http, uri):
    """GET a URI and return the body, raising if the response isn't a 200."""
    response = http.request("GET", uri, timeout=HTTP_TIMEOUT)
    if response.status != 200:
        raise ValueError(
            f"[ERROR] {response.status} response from Bing server for '{uri}'"
        )
    return response.data


def lambda_handler(event, context):
    http = urllib3.PoolManager()

    # look up today's image, then download it
    archive = json.loads(fetch(http, BING_URI_BASE + BING_HP_IMAGE_ARCHIVE))
    image = fetch(http, BING_URI_BASE + archive["images"][0]["url"])

    # don't replace a good image with an error page that was served as a 200
    if not image.startswith(b"\xff\xd8"):
        raise ValueError("[ERROR] Bing server did not return a JPEG image")

    if event.get("mode") == "local":
        # write to img/ in this repo
        dest = Path(__file__).resolve().parents[2] / DEST_KEY
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(image)
        return {"statusCode": 200, "body": "File copied to local!"}

    boto3.client("s3").put_object(
        Bucket=DEST_BUCKET,
        Key=DEST_KEY,
        Body=image,
        ContentType="image/jpeg",
        CacheControl=CACHE_CONTROL,
    )
    return {"statusCode": 200, "body": "File copied to S3 bucket!"}
