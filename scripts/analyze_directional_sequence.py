from decimal import Decimal
from typing import List, Dict, Any

def analyze_directional_sequence(
    raw_phrase: str, 
    pivot_delimiter: str = "န",
    window_size: int = 3
) -> Dict[str, Any]:
    """
    Parses a full directional phrase containing a central delimiter (e.g., 'န'),
    verifies forward-to-backward symmetry, sets precision/infinity bounds using Decimal,
    and tags sliding windows that span across the directional transition boundary.
    """
    try:
        nanosecond_precision = Decimal("1e-9")  # 1 nanosecond
        infinity_bound = Decimal("Infinity")
        
        if not raw_phrase:
            raise ValueError("raw_phrase string cannot be empty.")
        if window_size < 1:
            raise ValueError("window_size must be at least 1.")

        if pivot_delimiter and pivot_delimiter in raw_phrase:
            parts = raw_phrase.split(pivot_delimiter)
            if len(parts) != 2:
                raise ValueError(f"Expected exactly one '{pivot_delimiter}' delimiter in phrase.")
            forward_str, backward_str = parts[0], parts[1]
            forward_digits = list(forward_str)
            backward_digits = list(backward_str)
            
            expected_backward = list(reversed(forward_digits))
            is_exact_mirror = (backward_digits == expected_backward)
            
            full_sequence = forward_digits + [pivot_delimiter] + backward_digits
            pivot_index = len(forward_digits)
            backward_start_idx = pivot_index + 1
        else:
            mid = len(raw_phrase) // 2
            forward_digits = list(raw_phrase[:mid])
            backward_digits = list(raw_phrase[mid:])
            expected_backward = list(reversed(forward_digits))
            is_exact_mirror = (backward_digits == expected_backward)
            
            full_sequence = forward_digits + backward_digits
            pivot_index = len(forward_digits)
            backward_start_idx = pivot_index

        total_length = len(full_sequence)

        if window_size > total_length:
            raise ValueError(f"window_size ({window_size}) exceeds total sequence length ({total_length}).")

        element_metadata = []
        for idx, val in enumerate(full_sequence):
            timestamp_offset = Decimal(idx) * nanosecond_precision
            
            if idx < pivot_index:
                direction = "FORWARD"
                is_pivot = False
            elif pivot_delimiter and idx == pivot_index and val == pivot_delimiter:
                direction = "PIVOT_DELIMITER"
                is_pivot = True
            else:
                direction = "BACKWARD"
                is_pivot = (idx == backward_start_idx)
                
            element_metadata.append({
                "index": idx,
                "value": val,
                "direction": direction,
                "is_pivot_boundary": is_pivot,
                "timestamp_offset": str(timestamp_offset)
            })

        tagged_windows = []
        custom_tag_key = r" \[\pi \] & '"
        
        for start_idx in range(total_length - window_size + 1):
            end_idx = start_idx + window_size
            window_slice = full_sequence[start_idx:end_idx]
            window_str = "".join(window_slice)
            
            spans_boundary = (start_idx < pivot_index) and (end_idx > pivot_index)
            
            if spans_boundary:
                tag = "DIRECTIONAL_MATCH_SPAN"
            elif end_idx <= pivot_index:
                tag = "PURE_FORWARD"
            else:
                tag = "PURE_BACKWARD"

            tagged_windows.append({
                "window_range": [start_idx, end_idx - 1],
                "elements": window_slice,
                "substring": window_str,
                "spans_boundary": spans_boundary,
                custom_tag_key: tag
            })

        return {
            "raw_phrase": raw_phrase,
            "precision_step": str(nanosecond_precision),
            "upper_bound": str(infinity_bound),
            "pivot_delimiter": pivot_delimiter if pivot_delimiter in raw_phrase else None,
            "pivot_index": pivot_index,
            "forward_digits": forward_digits,
            "backward_digits": backward_digits,
            "is_exact_mirror": is_exact_mirror,
            "full_sequence": full_sequence,
            "element_metadata": element_metadata,
            "windows": tagged_windows
        }

    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    full_phrase = "militumituluနulutimutilim"
    result = analyze_directional_sequence(
        raw_phrase=full_phrase, 
        pivot_delimiter="န", 
        window_size=5
    )
    import json
    print(json.dumps(result, indent=2, ensure_ascii=False))
