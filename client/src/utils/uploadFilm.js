import axios from 'axios';

const API = `${import.meta.env.VITE_API_URL}/api/v1/films/admin/uploads`;
const PARALLEL_PARTS = 4;
const MAX_ATTEMPTS = 5;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Upload a film in several parts at once. A part that fails is retried on its
 * own, so a short connection drop does not restart the whole upload.
 */
export const uploadFilm = async (file, { customerCode, signal, onProgress }) => {
  const config = { withCredentials: true, signal };
  const { data } = await axios.post(
    API,
    { fileName: file.name, size: file.size, customerCode },
    config
  );
  const { uploadId, chunkSize } = data;
  const url = `${API}/${uploadId}`;
  const parts = Math.ceil(file.size / chunkSize);
  const sent = new Array(parts).fill(0);
  let nextPart = 0;
  let failed = false;

  const sendPart = async (index) => {
    const start = index * chunkSize;
    const blob = file.slice(start, Math.min(start + chunkSize, file.size));

    for (let attempt = 1; ; attempt++) {
      try {
        await axios.put(`${url}/${index}`, blob, {
          ...config,
          headers: { 'Content-Type': 'application/octet-stream' },
          onUploadProgress: ({ loaded }) => {
            sent[index] = Math.min(loaded, blob.size);
            const total = sent.reduce((sum, bytes) => sum + bytes, 0);
            onProgress(Math.floor((total / file.size) * 100));
          },
        });
        return;
      } catch (err) {
        sent[index] = 0;
        const status = err.response?.status;
        const canRetry = !axios.isCancel(err) && (!status || status >= 500);
        if (!canRetry || failed || attempt === MAX_ATTEMPTS) throw err;
        await wait(1000 * 2 ** (attempt - 1));
      }
    }
  };

  const worker = async () => {
    while (nextPart < parts && !failed) await sendPart(nextPart++);
  };

  try {
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL_PARTS, parts) }, worker)
    );
    return (await axios.post(`${url}/complete`, {}, config)).data;
  } catch (err) {
    failed = true;
    axios.delete(url, { withCredentials: true }).catch(() => {});
    throw err;
  }
};
