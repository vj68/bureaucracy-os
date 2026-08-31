from app.demo_data import initial_state
from app.graph import DependencyGraph


def test_descendants_follow_administrative_dependencies():
    state = initial_state()
    graph = DependencyGraph(state.nodes, state.edges)
    descendants = set(graph.descendants(["student-checkin"]))
    assert descendants == {"student-checkin", "student-status", "classes", "banking", "employment"}


def test_fixture_contains_only_resolvable_edges():
    state = initial_state()
    graph = DependencyGraph(state.nodes, state.edges)
    for edge in state.edges:
        graph.require_nodes([edge.source, edge.target])

