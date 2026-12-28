import axios from 'axios';

/** Upload a logo or frontpage file. It does not use the admin's own storage. */
export const uploadSiteAsset = async (file) => {
  const type = file.type.startsWith('video/') ? 'video' : 'image';
  const formData = new FormData();
  // Must come before the file so the server knows about it in time
  formData.append('isSiteAsset', 'true');
  formData.append(type, file);
  const { data } = await axios.post(
    `${import.meta.env.VITE_API_URL}/api/v1/upload`,
    formData,
    { withCredentials: true }
  );
  return { type, url: data.url };
};
