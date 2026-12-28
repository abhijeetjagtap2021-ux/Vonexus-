import tempfile
import unittest
from pathlib import Path

from app import app


class CalendarApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        app.config["DATABASE"] = Path(self.temp_dir.name) / "test-calendar.db"
        self.client = app.test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_calendar_event_crud(self):
        event = {
            "title": "Project meeting",
            "date": "2030-05-10",
            "time": "14:30",
            "reminder": 15,
            "reminderSent": False,
        }

        created = self.client.post("/api/calendar/events", json=event)
        self.assertEqual(created.status_code, 201)
        saved_event = created.get_json()
        self.assertIsInstance(saved_event["id"], int)

        listed = self.client.get("/api/calendar/events")
        self.assertEqual(listed.get_json(), [saved_event])

        updated = self.client.put(
            f"/api/calendar/events/{saved_event['id']}",
            json={**event, "title": "Updated meeting", "reminder": 30},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["title"], "Updated meeting")
        self.assertEqual(updated.get_json()["reminder"], 30)

        deleted = self.client.delete(f"/api/calendar/events/{saved_event['id']}")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(self.client.get("/api/calendar/events").get_json(), [])

    def test_invalid_calendar_event_is_rejected(self):
        response = self.client.post(
            "/api/calendar/events",
            json={"title": "Invalid date", "date": "not-a-date", "time": "14:30"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("date", response.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
