"""Security of sharing a project with a partner (adding, changing and removing members)."""
from tests.conftest import span


def setup_owner_and_partner(h, role="viewer"):
    owner, partner = h.register("owner@x.io"), h.register("partner@x.io")
    pid = h.project(owner, "shared")
    r = h.c.post(f"/v1/projects/{pid}/members", json={"email": "partner@x.io", "role": role}, headers=owner)
    assert r.status_code == 201, r.text
    return owner, partner, pid


def test_only_owners_can_add_partners(client, h):
    owner, partner, pid = setup_owner_and_partner(h, "editor")
    h.register("third@x.io")
    for who in (partner, {"X-API-Key": h.key(owner, pid, ("admin",))}):
        r = client.post(f"/v1/projects/{pid}/members", json={"email": "third@x.io", "role": "viewer"}, headers=who)
        assert r.status_code in (401, 403)
    assert client.get(f"/v1/projects/{pid}/members", headers=partner).status_code == 403


def test_partner_sees_only_the_shared_project(client, h):
    owner, partner, pid = setup_owner_and_partner(h)
    other = h.project(owner, "private-of-owner")
    assert [p["id"] for p in client.get("/v1/projects", headers=partner).json()] == [pid]
    assert client.get(f"/v1/projects/{other}", headers=partner).status_code == 404
    assert client.get(f"/v1/projects/{other}/traces", headers=partner).status_code == 404


def test_removed_partner_loses_access_immediately(client, h):
    owner, partner, pid = setup_owner_and_partner(h)
    assert client.get(f"/v1/projects/{pid}/traces", headers=partner).status_code == 200
    pid_user = client.get("/v1/me", headers=partner).json()["id"]
    assert client.delete(f"/v1/projects/{pid}/members/{pid_user}", headers=owner).status_code == 204
    # same, still-valid JWT: access is checked on every request, not baked into the token
    assert client.get(f"/v1/projects/{pid}/traces", headers=partner).status_code == 404
    assert client.get("/v1/projects", headers=partner).json() == []


def test_role_changes_take_effect_at_once(client, h):
    owner, partner, pid = setup_owner_and_partner(h, "viewer")
    rule = {"name": "r", "kind": "no_errors"}
    assert client.post(f"/v1/projects/{pid}/evals/rules", json=rule, headers=partner).status_code == 403
    client.post(f"/v1/projects/{pid}/members", json={"email": "partner@x.io", "role": "editor"}, headers=owner)
    assert client.post(f"/v1/projects/{pid}/evals/rules", json=rule, headers=partner).status_code == 201
    client.post(f"/v1/projects/{pid}/members", json={"email": "partner@x.io", "role": "viewer"}, headers=owner)
    assert client.post(f"/v1/projects/{pid}/evals/rules", json=rule, headers=partner).status_code == 403


def test_a_project_can_never_be_left_without_an_owner(client, h):
    owner, partner, pid = setup_owner_and_partner(h)
    me = client.get("/v1/me", headers=owner).json()["id"]
    demote = client.post(f"/v1/projects/{pid}/members", json={"email": "owner@x.io", "role": "viewer"}, headers=owner)
    assert demote.status_code == 409
    assert client.delete(f"/v1/projects/{pid}/members/{me}", headers=owner).status_code == 409
    # with a second owner, stepping down is allowed
    client.post(f"/v1/projects/{pid}/members", json={"email": "partner@x.io", "role": "owner"}, headers=owner)
    assert client.post(f"/v1/projects/{pid}/members", json={"email": "owner@x.io", "role": "viewer"},
                       headers=owner).status_code == 201


def test_member_input_is_validated(client, h):
    owner, _, pid = setup_owner_and_partner(h)
    url = f"/v1/projects/{pid}/members"
    assert client.post(url, json={"email": "partner@x.io", "role": "superadmin"}, headers=owner).status_code == 422
    assert client.post(url, json={"email": "x", "role": "viewer"}, headers=owner).status_code in (404, 422)
    assert client.post(url, json={"role": "viewer"}, headers=owner).status_code == 422
    assert client.post(url, json={"email": "nobody@x.io", "role": "viewer"}, headers=owner).status_code == 404
    # case-insensitive e-mail, and adding twice just updates the role (no duplicate membership)
    for _ in range(2):
        assert client.post(url, json={"email": "PARTNER@X.IO", "role": "editor"}, headers=owner).status_code == 201
    assert len(client.get(url, headers=owner).json()) == 2


def test_partner_cannot_use_owner_only_actions(client, h):
    owner, partner, pid = setup_owner_and_partner(h, "editor")
    base = f"/v1/projects/{pid}"
    assert client.post(f"{base}/api-keys", json={"name": "k"}, headers=partner).status_code == 403
    assert client.get(f"{base}/api-keys", headers=partner).status_code == 403
    assert client.delete(base, headers=partner).status_code == 403
    assert client.get(f"{base}/members", headers=partner).status_code == 403


def test_partner_data_is_not_mixed_with_the_partners_own_projects(client, h):
    owner, partner, pid = setup_owner_and_partner(h)
    mine = h.project(partner, "partner-own")
    key_owner, key_mine = h.key(owner, pid), h.key(partner, mine)
    client.post("/v1/ingest", json={"spans": [span("same", "s", "owner-run", "agent")]}, headers={"X-API-Key": key_owner})
    client.post("/v1/ingest", json={"spans": [span("same", "s", "partner-run", "agent")]}, headers={"X-API-Key": key_mine})
    assert client.get(f"/v1/projects/{pid}/traces/same", headers=partner).json()["name"] == "owner-run"
    assert client.get(f"/v1/projects/{mine}/traces/same", headers=partner).json()["name"] == "partner-run"


def test_keys_are_not_tied_to_the_person_who_created_them(client, h):
    """Documented behaviour: removing a partner does not revoke project API keys they created.
    The owner must revoke keys explicitly. This test pins that fact so a change is a conscious one."""
    owner, partner, pid = setup_owner_and_partner(h)
    client.post(f"/v1/projects/{pid}/members", json={"email": "partner@x.io", "role": "owner"}, headers=owner)
    key = h.key(partner, pid)
    uid = client.get("/v1/me", headers=partner).json()["id"]
    client.delete(f"/v1/projects/{pid}/members/{uid}", headers=owner)
    assert client.post("/v1/ingest", json={"spans": []}, headers={"X-API-Key": key}).status_code == 202
    kid = client.get(f"/v1/projects/{pid}/api-keys", headers=owner).json()[0]["id"]
    client.delete(f"/v1/projects/{pid}/api-keys/{kid}", headers=owner)
    assert client.post("/v1/ingest", json={"spans": []}, headers={"X-API-Key": key}).status_code == 401
