# website_screensaver

A web page meant to be used as a screensaver. It shows a large 12-hour clock over
Bing's image of the day, with the image's title and photo credit in the corner.

Live page: <https://website-screensaver.s3.amazonaws.com/index.html>

Use the `https://` address. The bucket's `http://` website address also works, but
Chrome may block it or show a warning.

## How it works

- **The page** (`index.html`, `css/`, `js/`) is static, with no build step. It
  shows `img/image.jpg` full screen, so it can be left open for days. It checks
  `img/image.json` for a new image every hour, and downloads the image only when it
  has changed. The clock and caption drift slowly to avoid screen
  burn-in.
- **The Lambda** (`lambda/updateImage/`) downloads Bing's current image of the day
  (US market) in 4K, or 1920x1080 if there is no 4K version. It saves it as
  `img/image.jpg` in the `website-screensaver` S3 bucket, replacing the previous
  one. Next to it, `img/image.json` holds a version that changes with the image, plus
  its title and photo credit.

The `img/` folder is not stored in git.

## Running locally

You need Python 3 with `pip` and `venv`.

```bash
# install the dependencies in a virtual environment
python3 -m venv .venv
source .venv/bin/activate
./lambda/updateImage/pip_install.sh

# download today's image and caption to img/
./lambda/updateImage/run_lambda.sh

# serve the page at http://localhost:8000
python3 -m http.server
```

`run_lambda.sh` passes `event.json` to the Lambda. Its `"mode": "local"` setting
saves the files to this repo instead of S3, so no AWS credentials are needed.

## Deploying

There is no deployment automation in this repo.

**Page:** upload `index.html`, `css/` and `js/` to the root of the
`website-screensaver` bucket, for example:

```bash
aws s3 cp index.html s3://website-screensaver/ --cache-control no-cache
aws s3 cp css s3://website-screensaver/css --recursive --cache-control no-cache
aws s3 cp js s3://website-screensaver/js --recursive --cache-control no-cache
```

`no-cache` makes browsers check for a newer version each time the page loads.
Without it they can keep using old files. Pages that are already open need a refresh
to pick up changes.

**Lambda:** deploy `lambda_function.py` to the `updateImage` function in `us-east-1`,
which uses a Python runtime with:

| Setting    | Value                                                                          |
| ---------- | ------------------------------------------------------------------------------ |
| Handler    | `lambda_function.lambda_handler`                                               |
| Timeout    | 30 seconds (the 3-second default is too short)                                 |
| Permission | `s3:PutObject` on `arn:aws:s3:::website-screensaver/img/*`                     |
| Trigger    | The `update-image` schedule in EventBridge Scheduler, daily at 6:00 AM Eastern |

`boto3` and `urllib3` come with the AWS Python runtimes, so nothing else needs to be
packaged. The event can be anything that doesn't set `"mode": "local"`.

To use a different bucket, change `DEST_BUCKET` in `lambda_function.py`.

## Image rights

The images belong to their photographers and agencies, and Bing says their use is
"restricted to wallpaper only". Keep that in mind before making the page public.
