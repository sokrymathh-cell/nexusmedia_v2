# Project Media Uploads

Media stored in the project root `/uploads` folder follows these rules:

- **Videos (`Local PC File` only)**: Videos with file type **`Local PC`** (`Local PC File`) are copied into `/uploads/models/{model_name}/videos/` (or `/uploads/videos/` if unassigned). Stream/embed links (`MP4`, `IF`, `M3U8`) and `Database` videos are not copied here.
- **Images (Local Images)**: Local images (photos, avatars, and video cover thumbnails) are copied into `/uploads/models/{model_name}/images/` (or `/uploads/images/` if unassigned).
