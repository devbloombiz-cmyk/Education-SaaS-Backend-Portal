import axios from 'axios';
import fs from 'fs';
import tus from 'tus-js-client';

const VIMEO_BASE = 'https://api.vimeo.com';
const ACCESS_TOKEN = process.env.VIMEO_ACCESS_TOKEN; // set in env

if (!ACCESS_TOKEN) {
  console.warn('VIMEO_ACCESS_TOKEN not set — Vimeo operations will fail until configured.');
}

const axiosInstance = axios.create({
  baseURL: VIMEO_BASE,
  headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function createVideoResource(fileSize, metadata = {}) {
  const body = {
    upload: { approach: 'tus', size: fileSize },
    name: metadata.title || metadata.name,
    description: metadata.description || ''
  };
  const res = await axiosInstance.post('/me/videos', body);
  return res.data;
}

function uploadWithTus(filePath, uploadLink, onProgress) {
  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(fs.createReadStream(filePath), {
      endpoint: uploadLink,
      uploadUrl: uploadLink,
      metadata: {},
      chunkSize: 5 * 1024 * 1024,
      retryDelays: [0, 1000, 3000, 5000],
      onError: function (error) {
        reject(error);
      },
      onProgress: function (bytesUploaded, bytesTotal) {
        if (onProgress) onProgress(bytesUploaded / bytesTotal);
      },
      onSuccess: function () {
        resolve(upload.url);
      }
    });

    upload.start();
  });
}

export async function uploadVideo(filePath, metadata = {}) {
  const size = fs.statSync(filePath).size;
  // 1) create resource
  const createRes = await createVideoResource(size, metadata);
  const uploadLink = createRes.upload.upload_link || createRes.upload.upload_link_secure || createRes.upload.upload_link;
  // 2) perform tus upload
  await uploadWithTus(filePath, uploadLink);
  // 3) fetch video data
  const videoUri = createRes.uri; // like /videos/{id}
  const videoId = videoUri.split('/').pop();
  let videoData = await getVideo(videoId);

  // Vimeo may briefly return duration=0 right after upload while processing metadata.
  if (!(Number(videoData?.duration) > 0)) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await sleep(2000);
      videoData = await getVideo(videoId);
      if (Number(videoData?.duration) > 0) {
        break;
      }
    }
  }

  return { videoId, videoData };
}

export async function getVideo(videoId) {
  const res = await axiosInstance.get(`/videos/${videoId}`);
  return res.data;
}

export async function deleteVideo(videoId) {
  const res = await axiosInstance.delete(`/videos/${videoId}`);
  return res.status === 204;
}

export async function updateVideo(videoId, data = {}) {
  const res = await axiosInstance.patch(`/videos/${videoId}`, data);
  return res.data;
}

export default { uploadVideo, getVideo, deleteVideo, updateVideo };
