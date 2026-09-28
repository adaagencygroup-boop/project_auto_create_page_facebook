"""
gemini_client.py
Gọi Google Gemini 2.5 Flash API để sinh nội dung cho Page Facebook.
Trả về JSON thuần túy gồm: category, bio, post_content, avatar_prompt, cover_prompt.
"""
import json
import logging
import re
from typing import Optional
import google.generativeai as genai

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """Bạn là chuyên gia marketing số và giám đốc sáng tạo thương hiệu hàng đầu thế giới (Brand Creative Director).
Nhiệm vụ của bạn là phân tích tên thương hiệu được cung cấp, nhận diện chính xác ngành nghề, sau đó sáng tạo bộ nội dung Fanpage và các Prompt tạo ảnh AI chi tiết, sống động, đẳng cấp studio.
Luôn trả về định dạng JSON thuần túy (không dùng markdown code fence, không thêm giải thích)."""

USER_PROMPT_TEMPLATE = """Dựa vào tên Page: '{page_name}', hãy phân tích lĩnh vực kinh doanh và trả về định dạng JSON thuần túy gồm:
1. "category": 1 hạng mục chuẩn xác và phổ biến nhất của Facebook tương ứng với ngành nghề (ví dụ: "Nhà hàng", "Quần áo (Thương hiệu)", "Sức khỏe/sắc đẹp", "Dịch vụ kinh doanh", "Cửa hàng tạp hóa").
2. "bio": Mô tả ngắn dưới 150 ký tự, chuẩn SEO, cuốn hút, toát lên sự chuyên nghiệp và uy tín của thương hiệu.
3. "post_content": Bài viết chào mừng ra mắt trang khoảng 100-150 từ, văn phong truyền cảm hứng, thân thiện, có kèm hashtag #{tag} và hashtag ngành liên quan. QUY TẮC: Không dùng dấu ngoặc kép " trong nội dung văn bản.
4. "avatar_prompt": Prompt tiếng Anh cô đọng (45-65 từ) cho AI vẽ Logo: 3D vector emblem badge logo sang trọng, biểu tượng đặc trưng rõ nét của ngành, đặt chính giữa khung hình, ánh sáng studio, viền kim loại bóng bẩy, nền sạch tương phản cao, 8k resolution, sắc nét.
5. "cover_prompt": Prompt tiếng Anh cô đọng (50-70 từ) cho AI vẽ Ảnh bìa Facebook Banner (tỷ lệ 1640x624): Phong cách commercial advertising banner hiện đại, phối cảnh 3D sống động hợp ngành nghề, ánh sáng cinematic volumetric, chiều sâu trường ảnh tốt, màu sắc hài hòa cao cấp, bắt mắt.
6. "post_image_prompt": Prompt tiếng Anh cô đọng (50-70 từ) cho AI vẽ Ảnh bài đăng (vuông 1:1): Ảnh quảng cáo mãn nhãn, tái hiện sống động sản phẩm hoặc dịch vụ cốt lõi của '{page_name}', commercial photography hoặc octane 3D render, màu sắc rực rỡ, sắc nét.

Chỉ trả về JSON thuần túy, không thêm bất kỳ văn bản nào khác."""


def _extract_json(text: str) -> dict:
    """Trích xuất JSON từ response, xử lý trường hợp có markdown wrapper hoặc unescaped newlines."""
    cleaned = text.strip()
    
    # Loại bỏ markdown code fences nếu có
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    
    # Thử parse trực tiếp với strict=False
    try:
        return json.loads(cleaned, strict=False)
    except json.JSONDecodeError:
        pass

    # Trích xuất đoạn từ dấu '{' ĐẦU TIÊN đến dấu '}' CUỐI CÙNG (tránh lỗi non-greedy của regex)
    start_idx = cleaned.find("{")
    end_idx = cleaned.rfind("}")
    if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
        json_candidate = cleaned[start_idx : end_idx + 1]
        try:
            return json.loads(json_candidate, strict=False)
        except json.JSONDecodeError:
            pass

        # Xử lý dọn dẹp các ký tự xuống dòng rác trong string
        try:
            sanitized = re.sub(r'(?<!\\)\n', r'\\n', json_candidate)
            return json.loads(sanitized, strict=False)
        except Exception:
            pass

    # Thử dọn dẹp toàn bộ cleaned string
    try:
        sanitized = re.sub(r'(?<!\\)\n', r'\\n', cleaned)
        return json.loads(sanitized, strict=False)
    except Exception:
        pass

    raise ValueError(f"Cannot extract valid JSON from Gemini response: {text[:200]}")


class GeminiClient:
    """Client giao tiếp với Google Gemini API."""

    def __init__(self, api_key: str):
        genai.configure(api_key=api_key)
        self.api_key = api_key
        logger.info("Gemini client initialized with API Key")

    def generate_page_content(self, page_name: str, preferred_model: str = None) -> dict:
        """
        Sinh nội dung cho một Page Facebook với tùy chọn Model từ người dùng.
        Args:
            page_name: Tên trang cần tạo nội dung.
            preferred_model: Model do người dùng chọn (ví dụ: gemini-1.5-flash, gemini-2.0-flash, v.v.)
        Returns:
            dict với các key: category, bio, post_content, avatar_prompt, cover_prompt, post_image_prompt
        """
        tag = page_name.replace(" ", "").replace("-", "")
        prompt = USER_PROMPT_TEMPLATE.format(page_name=page_name, tag=tag)

        # Danh sách các model chính thức hỗ trợ thế hệ Gemini 2.5 / 3.5 / 3.8 mới nhất
        official_defaults = [
            "gemini-3.8-flash",
            "gemini-3.5-flash",
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-2.5-pro",
            "gemini-flash-latest",
        ]

        # Xây dựng danh sách ưu tiên thử
        candidate_models = []
        if preferred_model:
            # Tự động nâng cấp nếu người dùng chọn model cũ đã bị Google khai tử
            if any(old in preferred_model for old in ["1.5", "1.0", "2.0"]):
                preferred_model = "gemini-2.5-flash"
            candidate_models.append(preferred_model)
            if not preferred_model.startswith("models/"):
                candidate_models.append(f"models/{preferred_model}")

        for m in official_defaults:
            if m not in candidate_models and f"models/{m}" not in candidate_models:
                candidate_models.append(m)

        errors_log = []
        for model_name in candidate_models:
            try:
                logger.info(f"Calling Gemini model '{model_name}' for page: '{page_name}'")
                
                raw_text = None
                # Thử với response_mime_type="application/json"
                try:
                    model = genai.GenerativeModel(
                        model_name=model_name,
                        system_instruction=SYSTEM_PROMPT,
                        generation_config=genai.GenerationConfig(
                            response_mime_type="application/json",
                            temperature=0.7,
                            max_output_tokens=4096,
                        )
                    )
                    response = model.generate_content(prompt)
                    raw_text = response.text
                except Exception as config_err:
                    logger.warning(f"Failed JSON mode for '{model_name}': {config_err}. Retrying standard config...")
                    model = genai.GenerativeModel(
                        model_name=model_name,
                        system_instruction=SYSTEM_PROMPT,
                        generation_config=genai.GenerationConfig(
                            temperature=0.7,
                            max_output_tokens=4096,
                        )
                    )
                    response = model.generate_content(prompt)
                    raw_text = response.text

                if not raw_text:
                    raise ValueError("Gemini returned empty response")

                logger.debug(f"Gemini raw response ({model_name}): {raw_text[:200]}")

                result = _extract_json(raw_text)

                required_keys = ["category", "bio", "post_content", "avatar_prompt", "cover_prompt"]
                missing = [k for k in required_keys if k not in result]
                if missing:
                    raise ValueError(f"Gemini response thiếu các trường: {missing}")

                # Nếu thiếu post_image_prompt thì tự bổ sung dựa trên cover_prompt & post_content
                if "post_image_prompt" not in result:
                    result["post_image_prompt"] = f"Vibrant advertising promotional poster illustration for {page_name}, {result.get('category', '')} concept, colorful dynamic graphic design"

                logger.info(f"Gemini content generated successfully using '{model_name}' for '{page_name}'")
                result["_used_model"] = model_name
                return result

            except Exception as e:
                logger.warning(f"Gemini model '{model_name}' failed: {e}")
                errors_log.append(f"[{model_name}: {e}]")

        raise ValueError(f"Tất cả các model Gemini ({candidate_models}) đều thất bại. Chi tiết: {' | '.join(errors_log)}")

    def generate_image_prompt_enhanced(self, base_prompt: str, style: str = "logo") -> str:
        """Nâng cao prompt tạo ảnh với style chuyên nghiệp hơn."""
        if style == "logo":
            return f"{base_prompt}, square format, professional logo design, clean background, high quality, vector style"
        elif style == "cover":
            return f"{base_prompt}, 820x312 banner format, professional business cover photo, vibrant colors, modern design"
        return base_prompt
