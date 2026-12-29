# ускорение: мелкие октавы шума срезаем, отскоков меньше, невидимое выкидываем
import bpy
def lighten(detail=4.):
    n = 0
    for t in [m.node_tree for m in bpy.data.materials if m.node_tree] + list(bpy.data.node_groups):
        for x in t.nodes:
            s = x.inputs.get('Detail') if hasattr(x, 'inputs') else None
            if s and not s.is_linked and s.default_value > detail: s.default_value = detail; n += 1
    return n
def quality(S0, spp, bounces=3):
    bpy.context.preferences.addons['cycles'].preferences.kernel_optimization_level = 'OFF'
    c = S0.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .06; c.adaptive_min_samples = 6; c.max_bounces = bounces + 1; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 10; c.use_auto_tile = False; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'FAST'; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True; S0.render.use_persistent_data = True
