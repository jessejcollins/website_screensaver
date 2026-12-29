import hashlib
import json
import os
from pathlib import Path

import boto3
import urllib3

BING_URI_BASE = "https://www.bing.com"
BING_HP_IMAGE_ARCHIVE = "/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=en-US"

# added to an image's "urlbase" to get it in 4K, resized by Bing to a smaller file than
# the original
BING_4K_SUFFIX = "_UHD.jpg&w=3840&h=2160&rs=1&c=4"

IMAGE_KEY = "img/image.jpg"
INFO_KEY = "img/image.json"

# let browsers cache both files for 1 day; js/script.js changes the URLs to get new ones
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
    details = archive["images"][0]
    try:
        image = fetch(http, BING_URI_BASE + details["urlbase"] + BING_4K_SUFFIX)
    except ValueError as error:
        # fall back to the default 1920x1080 image
        print(f"4K image not available, using 1920x1080: {error}")
        image = fetch(http, BING_URI_BASE + details["url"])

    # don't replace a good image with an error page that was served as a 200
    if not image.startswith(b"\xff\xd8"):
        raise ValueError("[ERROR] Bing server did not return a JPEG image")

    # the page downloads the image when "version" changes, and shows the rest as the
    # caption; "copyright" is a description and photo credit
    info = json.dumps(
        {
            "version": hashlib.sha256(image).hexdigest()[:16],
            "title": details.get("title"),
            "copyright": details.get("copyright"),
        }
    ).encode()

    # the image goes first, so a new version is never announced before it's there
    files = [
        (IMAGE_KEY, image, "image/jpeg"),
        (INFO_KEY, info, "application/json"),
    ]

    if event.get("mode") == "local":
        # write to img/ in this repo
        repo = Path(__file__).resolve().parents[2]
        for key, body, _ in files:
            dest = repo / key
            dest.parent.mkdir(exist_ok=True)
            dest.write_bytes(body)
        return {"statusCode": 200, "body": "Files copied to local!"}

    # set in the Lambda's environment variables
    bucket = os.environ["DEST_BUCKET"]
    s3 = boto3.client("s3")
    for key, body, content_type in files:
        s3.put_object(
            Bucket=bucket,
            Key=key,
            Body=body,
            ContentType=content_type,
            CacheControl=CACHE_CONTROL,
        )
    return {"statusCode": 200, "body": "Files copied to S3 bucket!"}
