cmake_minimum_required(VERSION 3.14)
project(Web3D LANGUAGES CXX)

if(NOT EMSCRIPTEN)
    message(FATAL_ERROR "Configure this project with the Emscripten toolchain")
endif()

add_subdirectory(vendor/MJKernel EXCLUDE_FROM_ALL)
add_executable(scene_picking cpp/scene_picking.cpp cpp/scene_image.cpp)
target_link_libraries(scene_picking PRIVATE Mesh Image)
target_link_options(scene_picking PRIVATE
    --no-entry
    "-sMODULARIZE=1"
    "-sEXPORT_ES6=1"
    "-sENVIRONMENT=web"
    "-sALLOW_MEMORY_GROWTH=1"
    "-sEXPORTED_RUNTIME_METHODS=['HEAPF32','HEAPU8']"
    "-sEXPORTED_FUNCTIONS=['_initialize_picking_mesh','_pick_mesh','_prepare_texture','_malloc','_free']"
)
set_target_properties(scene_picking PROPERTIES
    SUFFIX ".js"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}/public/wasm"
)
