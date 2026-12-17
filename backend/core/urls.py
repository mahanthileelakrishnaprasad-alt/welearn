from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views as v

router = DefaultRouter()
router.register("technologies", v.TechnologyViewSet, basename="technology")
L = {"get": "list", "post": "create"}
D = {"get": "retrieve", "patch": "partial_update", "put": "update", "delete": "destroy"}
C_D = {"patch": "partial_update", "delete": "destroy"}

urlpatterns = [
    path("auth/register/", v.RegisterView.as_view()),
    path("auth/login/", TokenObtainPairView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/me/", v.MeView.as_view()),
    path("technologies/<int:tech_id>/topics/", v.TopicViewSet.as_view(L)),
    path("technologies/<int:tech_id>/topics/reorder/", v.ReorderTopicsView.as_view()),
    path("technologies/<int:tech_id>/topics/positions/", v.BulkPositionsView.as_view()),
    path("technologies/<int:tech_id>/topics/<int:pk>/", v.TopicViewSet.as_view(D)),
    path("technologies/<int:tech_id>/connections/", v.ConnectionViewSet.as_view(L)),
    path("technologies/<int:tech_id>/connections/<int:pk>/", v.ConnectionViewSet.as_view(C_D)),
    path("technologies/<int:tech_id>/blocks/", v.BlockViewSet.as_view(L)),
    path("technologies/<int:tech_id>/blocks/<int:pk>/", v.BlockViewSet.as_view(C_D)),
    path("technologies/<int:tech_id>/roadmap/", v.RoadmapView.as_view()),
    path("technologies/<int:tech_id>/roadmap/import/", v.ImportOutlineView.as_view()),
    path("", include(router.urls)),
    path("backup/trigger/", v.BackupTriggerView.as_view()),
    path("backup/status/", v.BackupStatusView.as_view()),
    path("backup/cron/", v.BackupCronView.as_view()),
    path("activity/", v.ActivityView.as_view()),
    path("health/", v.HealthView.as_view()),
]
