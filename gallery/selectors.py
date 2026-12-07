from .models import GalleryImage


def get_recent_gallery_images(limit=8):
    """One cover photo per gallery (newest galleries first) so homepage
    showcases get variety across albums, not six shots of the same event."""
    picked = []
    seen = set()
    qs = (GalleryImage.objects.select_related('gallery')
          .exclude(image__isnull=True).exclude(image='')
          .order_by('-gallery__created_at', 'gallery__date', 'order'))
    for img in qs.iterator():
        if img.gallery_id in seen:
            continue
        seen.add(img.gallery_id)
        picked.append(img)
        if len(picked) >= limit:
            break
    return picked
