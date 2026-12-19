import platformAdminApi from "./platformAdminApi";

export const getWebsiteDesignPromotionConfig = async () => (await platformAdminApi.get("/website-design/promotions/config")).data;
export const listWebsiteDesignPromotions = async (params) => (await platformAdminApi.get("/website-design/promotions", { params })).data;
export const createWebsiteDesignPromotionDraft = async (payload) => (await platformAdminApi.post("/website-design/promotions", payload)).data;
export const updateWebsiteDesignPromotionDraft = async (id, payload) => (await platformAdminApi.patch(`/website-design/promotions/${id}`, payload)).data;
export const publishWebsiteDesignPromotion = async (id) => (await platformAdminApi.post(`/website-design/promotions/${id}/publish`)).data;
export const archiveWebsiteDesignPromotion = async (id) => (await platformAdminApi.post(`/website-design/promotions/${id}/archive`)).data;
export const duplicateWebsiteDesignPromotion = async (id, payload) => (await platformAdminApi.post(`/website-design/promotions/${id}/duplicate`, payload)).data;
export const previewWebsiteDesignPromotionImport = async (promotionCode) => (await platformAdminApi.post("/website-design/promotions/import/preview", { promotion_code: promotionCode })).data;
export const importWebsiteDesignPromotion = async (payload) => (await platformAdminApi.post("/website-design/promotions/import", payload)).data;
