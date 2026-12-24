"""取得訪客 IP，作為次數限制的分組依據。"""

from ipaddress import IPv6Address, ip_address, ip_network

from fastapi import Request


def client_key(request: Request, trusted_proxy_hops: int) -> str:
    """回傳訪客的分組鍵。

    X-Forwarded-For 左邊的值可由訪客任意偽造，只有「可信任代理」附加在右邊的值可用：
    前面有 N 層可信任代理時取右邊數來第 N 個。N 為 0、項目不足或格式不對時，用連線來源。
    """
    peer = request.client.host if request.client else "unknown"
    address = peer
    if trusted_proxy_hops > 0:
        forwarded = ",".join(request.headers.getlist("x-forwarded-for")).split(",")
        if len(forwarded) >= trusted_proxy_hops:
            address = forwarded[-trusted_proxy_hops].strip()
    return _normalize(address) or _normalize(peer) or peer


def _normalize(address: str) -> str | None:
    try:
        ip = ip_address(address)
    except ValueError:
        return None
    if isinstance(ip, IPv6Address):
        if ip.ipv4_mapped:
            return str(ip.ipv4_mapped)
        # 一個使用者通常拿到整段 /64，逐一位址計算等於沒有限制
        return str(ip_network((int(ip), 64), strict=False))
    return str(ip)
