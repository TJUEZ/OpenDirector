import pytest


@pytest.fixture(autouse=True)
def _not_apple_silicon(request, monkeypatch):
    if 'test_hardware_decoding' in request.node.nodeid:
        return
    from opendirector.media import processing
    monkeypatch.setattr(processing, '_apple_silicon', lambda: False)
