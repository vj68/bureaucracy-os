from collections import defaultdict, deque

from app.domain import DependencyEdge, ObligationNode, ScenarioState


class DependencyGraph:
    def __init__(self, nodes: list[ObligationNode], edges: list[DependencyEdge]):
        self.nodes = {node.id: node for node in nodes}
        self.outgoing: dict[str, list[str]] = defaultdict(list)
        self.incoming: dict[str, list[str]] = defaultdict(list)
        for edge in edges:
            self.outgoing[edge.source].append(edge.target)
            self.incoming[edge.target].append(edge.source)

    def descendants(self, node_ids: list[str]) -> list[str]:
        seen = set(node_ids)
        queue = deque(node_ids)
        while queue:
            current = queue.popleft()
            for child in self.outgoing[current]:
                if child not in seen:
                    seen.add(child)
                    queue.append(child)
        return list(seen)

    def require_nodes(self, node_ids: list[str]) -> list[ObligationNode]:
        missing = [node_id for node_id in node_ids if node_id not in self.nodes]
        if missing:
            raise ValueError(f"Unknown graph nodes: {', '.join(missing)}")
        return [self.nodes[node_id] for node_id in node_ids]


def node_map(state: ScenarioState) -> dict[str, ObligationNode]:
    return {node.id: node for node in state.nodes}

