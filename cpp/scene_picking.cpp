#include "RayCast.h"

namespace {
    Mesh::Mesh pickingMesh;
}

extern "C" void initialize_picking_mesh(const float* positions, unsigned vertexCount) {
    auto& vertices = pickingMesh.GetVertices();
    vertices.resize(vertexCount);
    for (unsigned i = 0; i < vertexCount; ++i) {
        vertices[i].position.Set(positions[0], positions[1], positions[2]);
        positions += 3;
    }
    pickingMesh.SetPrimitiveType(Mesh::Mesh::ePrimitiveType::TYPE_TRIANGLES);
}

extern "C" int pick_mesh(float ox, float oy, float oz, float dx, float dy, float dz) {
    const Math::Linef ray({ox, oy, oz}, {dx, dy, dz});
    float distance = 0;
    return !pickingMesh.IsEmpty() && Mesh::IntersectMesh(pickingMesh, ray, nullptr, distance);
}
