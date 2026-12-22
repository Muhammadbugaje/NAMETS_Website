from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache
from .models import Gallery, GalleryImage


@receiver(post_save, sender=Gallery)
@receiver(post_delete, sender=Gallery)
@receiver(post_save, sender=GalleryImage)
@receiver(post_delete, sender=GalleryImage)
def gallery_changed(sender, instance, **kwargs):
    cache.delete('hp_gallery')
    cache.delete('hp_gallery_v2')
