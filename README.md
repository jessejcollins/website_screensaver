# website_screensaver

A web page meant to be used as a screensaver. It shows a large 12-hour clock over
Bing's image of the day, with the image's title and photo credit in one corner and the
weather in another.

## Screenshots

![The page on a desktop screen, with the clock in the middle, the weather at the top right and the image caption at the bottom left](docs/screenshot-desktop.jpg)

On a phone, the 3-day forecast is left out to make room:

<img src="docs/screenshot-phone.jpg" alt="The page on a phone screen, with the weather, clock and image caption" width="250">

The background here is a [NASA photo](https://images.nasa.gov/details/iss072e159172), not a
Bing image. The weather is for New York City.

## How it works

- **The page** (`index.html`, `css/`, `js/`) is static, with no build step. It
  shows `img/image.jpg` full screen, so it can be left open for days. It checks
  `img/image.json` for a new image every hour, and downloads the image only when it
  has changed. The text drifts slowly to avoid screen burn-in.
- **The weather** comes from [Open-Meteo](https://open-meteo.com/), which is free for
  non-commercial use and needs no account. The page asks for it every 15 minutes, using
  the location in `config.json`. Without that file, the page shows no weather.
- **The Lambda** (`lambda/updateImage/`) downloads Bing's current image of the day
  (US market) in 4K, or 1920x1080 if there is no 4K version. It saves it as
  `img/image.jpg` in an S3 bucket, replacing the previous one. Next to it,
  `img/image.json` holds a version that changes with the image, plus its title and
  photo credit.

The `img/` folder and `config.json` are not stored in git.

## Running locally

You need Python 3 with `pip` and `venv`.

```bash
# install the dependencies in a virtual environment
python3 -m venv .venv
source .venv/bin/activate
./lambda/updateImage/pip_install.sh

# download today's image and caption to img/
./lambda/updateImage/run_lambda.sh

# optional: to show the weather, create config.json and set your location in it
cp config.example.json config.json

# serve the page at http://localhost:8000
python3 -m http.server
```

`run_lambda.sh` passes `event.json` to the Lambda. Its `"mode": "local"` setting
saves the files to this repo instead of S3, so no AWS credentials are needed.

## Deploying to AWS

The page is served straight from an S3 bucket, and a scheduled Lambda updates the
image. There is no deployment automation in this repo. In the steps below, replace
`YOUR_BUCKET` with your bucket's name.

### 1. Bucket access

Create an S3 bucket, then give it a bucket policy that lets your browser read the
files. This one only allows requests from a single IP address, so replace
`203.0.113.10` with your own public IP address:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadFromMyIpOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR_BUCKET/*",
      "Condition": {
        "IpAddress": { "aws:SourceIp": "203.0.113.10/32" }
      }
    }
  ]
}
```

If your IP address changes, the page stops loading until you update the policy.
Leaving out `Condition` makes the page public, so read [Image rights](#image-rights)
first.

### 2. Lambda

Deploy `lambda_function.py` to a Lambda function that uses a Python runtime, with
these settings:

| Setting              | Value                                                    |
| -------------------- | -------------------------------------------------------- |
| Handler              | `lambda_function.lambda_handler`                         |
| Timeout              | 30 seconds (the 3-second default is too short)           |
| Permission           | `s3:PutObject` on `arn:aws:s3:::YOUR_BUCKET/img/*`       |
| Environment variable | `DEST_BUCKET` set to `YOUR_BUCKET`                       |
| Trigger              | A daily schedule, for example with EventBridge Scheduler |

`boto3` and `urllib3` come with the AWS Python runtimes, so nothing else needs to be
packaged. The event can be anything that doesn't set `"mode": "local"`.

Run the function once to create the first image.

### 3. Page

Upload the page files to the root of the bucket:

```bash
aws s3 cp index.html s3://YOUR_BUCKET/ --cache-control no-cache
aws s3 cp css s3://YOUR_BUCKET/css --recursive --cache-control no-cache
aws s3 cp js s3://YOUR_BUCKET/js --recursive --cache-control no-cache
```

`no-cache` makes browsers check for a newer version each time the page loads.
Without it they can keep using old files. Pages that are already open need a refresh
to pick up changes.

To show the weather, copy `config.example.json` to `config.json`, set your location and
upload it too:

```bash
aws s3 cp config.json s3://YOUR_BUCKET/ --cache-control no-cache
```

Git ignores `config.json` to keep your location out of the repo, but anyone who can open
the page can read it.

Then open `https://YOUR_BUCKET.s3.amazonaws.com/index.html`. S3's website hosting
also works, but it only supports `http://`, which Chrome may block.

## Image rights

The images belong to their photographers and agencies, and Bing says their use is
"restricted to wallpaper only". Keep that in mind before making the page public.
