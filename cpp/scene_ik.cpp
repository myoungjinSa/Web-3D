#include "IKSolver.h"

extern "C" int solve_ik(float* coordinates, unsigned jointCount, float x, float y, float z) {
    if (!coordinates || jointCount < 2) {
        return 0;
    }

    std::vector<Math::Vec3f> initial;
    initial.reserve(jointCount);
    for (unsigned i = 0; i < jointCount; ++i) {
        const float* point = coordinates + i * 3;
        initial.emplace_back(point[0], point[1], point[2]);
    }

    Animation::IKChainGeometry chain;
    std::vector<Math::Vec3f> solved;
    if (!chain.Capture(initial) || !chain.Solve({x, y, z}, solved)) {
        return 0;
    }

    for (const auto& point : solved) {
        *coordinates++ = point.x;
        *coordinates++ = point.y;
        *coordinates++ = point.z;
    }
    return 1;
}
