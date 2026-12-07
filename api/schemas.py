"""Phase 3 — API v1 schemas (OpenAPI contract; feeds Zod in Phase 7 per plan)."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class HealthOut(BaseModel):
    status: str
    time: datetime
    db: str


class MeOut(BaseModel):
    id: int
    email: str
    full_name: str
    is_staff: bool
    is_exco_candidate: bool = False  # D7: promotion is admin-driven; reads current state
    unread_notifications: int = 0
    kind: str = ''
    is_alumni: bool = False
    matric_number: str = ''
    department: str = ''
    level: str = ''
    profile_completion: int = 0


class CourseOut(BaseModel):
    id: int
    name: str
    slug: str
    course_type: str
    description: str

    model_config = {'from_attributes': True}


class EventOut(BaseModel):
    id: int
    title: str
    slug: str
    start_datetime: datetime
    end_datetime: datetime
    location: str
    status: str = ''
    hero_layout: str = 'overlay'

    model_config = {'from_attributes': True}


class AnnouncementOut(BaseModel):
    id: int
    title: str
    slug: str
    category: str
    publish_at: datetime
    content: Optional[str] = None  # sanitised server-side before serialising

    model_config = {'from_attributes': True}


class ResultOut(BaseModel):
    course: str
    evaluation: str
    marks: str
    grade: str
    registration_number: str


class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime

    model_config = {'from_attributes': True}


class CbtCourseOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    icon: str
    question_count: int


class CbtQuestionOut(BaseModel):
    """NEVER carries correct_option / explanation (A-005)."""
    id: int
    question_text: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    topic: str
    difficulty: str
