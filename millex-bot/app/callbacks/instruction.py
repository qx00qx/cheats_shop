from aiogram.filters.callback_data import CallbackData


class InstructionCb(CallbackData, prefix="instruction"):
    source: str
    order_id: int
