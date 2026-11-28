import pytest

from app.routers.orders import normalize_instruction_link


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("https://millex.market/blog/vengeance", "/blog/vengeance"),
        ("/blogs/vengeance/", "/blog/vengeance"),
        ("blog/vengeance", "/blog/vengeance"),
    ],
)
def test_normalize_instruction_link_accepts_millex_blog_articles(value, expected):
    assert normalize_instruction_link(value) == expected


@pytest.mark.parametrize(
    "value",
    [
        "https://example.com/blog/vengeance",
        "https://millex.market/blog/vengeance?source=admin",
        "https://millex.market/profile",
        "",
    ],
)
def test_normalize_instruction_link_rejects_non_article_links(value):
    with pytest.raises(ValueError):
        normalize_instruction_link(value)
