import type { Point2 } from "../../math/point";
import { applyLocalForces, applySpringForce } from "./springForces";
import { integrateEuler } from "./integrators";
import type { SpringEdge, SpringNode, SpringSettings } from "./springTypes";

export class SpringSystem {
    readonly nodes: SpringNode[];
    readonly edges: readonly SpringEdge[];
    private readonly byId: Map<string, SpringNode>;

    constructor(
        nodes: SpringNode[],
        edges: readonly
            SpringEdge[]
    ) {
        this.nodes = nodes;
        this.edges = edges;
        this.byId = new Map(nodes.map(node => [node.id, node]));

        if (this.byId.size !== nodes.length || nodes.some(
            node => !Number.isFinite(node.mass) || node.mass <= 0
        )) {
            throw new Error("Ogiltiga noder eller massor");
        }

        for (const edge of edges) {
            if (!this.byId.has(edge.a) || !this.byId.has(edge.b)) {
                throw new Error("Fjädern refererar till en okänd nod");
            }
        }
    }

    moveNode(
        id: string,
        position: Point2
    ): void {
        const node = this.byId.get(id);
        if (node) {
            node.position = { ...position };
            node.velocity = { x: 0, y: 0 };
        }
    }

    step(
        dt: number,
        settings: SpringSettings,
        heldId?: string
    ): void {
        // Föregående tidsstegs krafter ersätts med
        // dämpning och återställande krafter.
        for (const node of this.nodes) {
            applyLocalForces(node, settings);
        }

        // Hämtar fjäderns båda ändpunkter.
        // Ackumulera samtliga fjäderkrafter.
        // Varje fjäder påverkar sina båda ändpunkter
        // med lika stora, motriktade krafter.
        //
        // Inga positioner förändras i denna fas.
        // Alla krafter beräknas från samma tidstillstånd.
        for (const edge of this.edges) {
            const a = this.byId.get(edge.a)!;
            const b = this.byId.get(edge.b)!;

            // Ackumulerar fjäderkraften i båda noderna.
            applySpringForce(a, b, settings.stiffness);
        }

        // Greppade och fixerade noder flyttas inte av fysikmotorn.
        // Greppade noder styrs av användaren.
        // Fixerade noder fungerar som förankringar.
        for (const node of this.nodes) {
            if (node.id === heldId || node.fixed) {
                node.velocity = { x: 0, y: 0 };
                continue;
            }
            // Uppdaterar hastighet och position.
            // Kraft -> acceleration -> hastighet -> position.
            integrateEuler(node, dt);
        }
    }

    reset(): void {
        for (const node of this.nodes) {
            node.position = { ...node.restPosition };
            node.velocity = { x: 0, y: 0 };
            node.force = { x: 0, y: 0 };
        }
    }
}
