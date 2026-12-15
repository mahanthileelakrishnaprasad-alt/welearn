from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from core.models import Technology, Topic, TopicConnection

L, M, A = "TO_LEARN", "TO_MASTER", "ALREADY_LEARNED"
SEED = {
    "Python": ("Code2", "#22D3EE", [
        ("Core Python", A, "Syntax, variables, control flow and functions."),
        ("List", A, "Ordered, mutable collection allowing duplicates; supports indexing and slicing."),
        ("Data Structures", A, "dict, set, tuple, list: pick by lookup, order and mutability needs."),
        ("OOP", M, "Classes bundle state and behaviour; inheritance and composition reuse code."),
        ("Decorators", M, "Functions that wrap other functions to add behaviour."),
        ("Asyncio", L, "Cooperative concurrency using async/await and an event loop.")]),
    "React": ("Atom", "#60A5FA", [
        ("JSX", A, "HTML-like syntax compiled to React.createElement calls."),
        ("Hooks", M, "useState/useEffect let function components hold state and side effects."),
        ("Context", L, "Passes data through the tree without prop drilling."),
        ("Reconciliation", L, "Diffing the virtual DOM to apply minimal DOM updates.")]),
    "Django": ("Server", "#34D399", [
        ("Models & ORM", A, "Python classes mapped to tables; queries via QuerySets."),
        ("Views & URLs", A, "URL patterns route requests to view callables."),
        ("DRF Serializers", M, "Convert model instances to JSON and validate input."),
        ("Signals", L, "Decoupled hooks fired on events like post_save.")]),
    "SQL": ("Database", "#A78BFA", [
        ("SELECT", A, "Reads rows; filter with WHERE, order with ORDER BY."),
        ("JOINs", M, "Combine rows from tables on matching keys (INNER, LEFT, ...)."),
        ("Indexes", L, "Auxiliary structures that speed lookups at a write cost."),
        ("Window Functions", L, "Calculations across related rows without collapsing them.")]),
}


class Command(BaseCommand):
    help = "Create demo user (demo / demo12345) with starter technologies."

    def handle(self, *a, **kw):
        user, made = User.objects.get_or_create(username="demo")
        if made:
            user.set_password("demo12345")
            user.save()
        for name, (icon, color, topics) in SEED.items():
            tech, new = Technology.objects.get_or_create(user=user, name=name, defaults={
                "icon_name": icon, "accent_color": color, "description": f"Starter roadmap for {name}."})
            if not new:
                continue
            objs = [Topic.objects.create(technology=tech, title=t, status=s, short_definition=d, order=i,
                                         position_x=(i % 3) * 260, position_y=(i // 3) * 150)
                    for i, (t, s, d) in enumerate(topics)]
            for x, y in zip(objs, objs[1:]):
                TopicConnection.objects.create(technology=tech, source_topic=x, target_topic=y)
        self.stdout.write("Seeded. Login: demo / demo12345")
