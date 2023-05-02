import boto3
import json
import shutil
import urllib3

BING_URI_BASE = "http://www.bing.com"
BING_HP_IMAGE_ARCHIVE = "/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=en-US"

def lambda_handler(event, context):

    http = urllib3.PoolManager()

    hp_image_archive_uri = BING_URI_BASE + BING_HP_IMAGE_ARCHIVE

    # open the Bing HPImageArchive URI and ask for a js/json response
    response1 = http.request("GET", hp_image_archive_uri)
    
    if response1.status == 200:
        json_response = json.loads(response1.data.decode('utf-8'))
        wallpaper_path = json_response['images'][0]['url']
        filename = "/tmp/image.jpg"
        wallpaper_uri = BING_URI_BASE + wallpaper_path
    
        # open the actual wallpaper uri, and write the response as an image on the filesystem
        # response2 = requests.get(wallpaper_uri)
        response2 = http.request("GET", wallpaper_uri)
        if response2.status == 200:
            with open(filename, 'wb') as f:
                f.write(response2.data)
        else:
            raise ValueError("[ERROR] non-200 response from Bing server for '{}'".format(wallpaper_uri))
    else: 
        raise ValueError("[ERROR] non-200 response from Bing server for '{}'".format(BING_URI_BASE + BING_WALLPAPER_PATH))
    
    if 'mode' not in event or event['mode'] != 'local':
        # Set up S3 client
        s3 = boto3.client('s3')

        # Set up file and bucket names
        source_file = '/tmp/image.jpg'
        dest_bucket = 'website-screensaver'
        dest_key = 'img/image.jpg'

        # Copy file to S3 bucket
        s3.upload_file(source_file, dest_bucket, dest_key)

        # return success message
        return {
            'statusCode': 200,
            'body': 'File copied to S3 bucket!'
        }
    else:
        shutil.copy('/tmp/image.jpg', '../../img/image.jpg')

        # return success message
        return {
            'statusCode': 200,
            'body': 'File copied to local!'
        }
