from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from .models import OfficeAssignment


@receiver(post_save, sender=OfficeAssignment)
def sync_group_membership_on_assign(sender, instance, created, **kwargs):
    """Keep the user's office group in sync with the assignment's is_active.

    GAP-01: deactivating an assignment (is_active=False) used to leave the
    group behind; only deleting the row removed it.
    """
    group = instance.office.linked_group
    if not group:
        return
    if instance.is_active:
        instance.user.groups.add(group)
        return
    still_linked = OfficeAssignment.objects.filter(
        user=instance.user,
        office__linked_group=group,
        is_active=True,
    ).exclude(pk=instance.pk).exists()
    if not still_linked:
        instance.user.groups.remove(group)


@receiver(post_delete, sender=OfficeAssignment)
def sync_group_membership_on_remove(sender, instance, **kwargs):
    """Remove user from linked_group if no other active office links to it."""
    if instance.office.linked_group:
        still_linked = OfficeAssignment.objects.filter(
            user=instance.user,
            office__linked_group=instance.office.linked_group,
            is_active=True
        ).exclude(pk=instance.pk).exists()
        if not still_linked:
            instance.user.groups.remove(instance.office.linked_group)